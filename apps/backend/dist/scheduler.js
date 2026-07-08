"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.startSchedulerTick = startSchedulerTick;
exports.stopSchedulerTick = stopSchedulerTick;
const client_1 = require("@prisma/client");
const ioredis_1 = __importDefault(require("ioredis"));
const prisma = new client_1.PrismaClient();
let tickInterval = null;
async function startSchedulerTick(app) {
    const redis = new ioredis_1.default(process.env.REDIS_URL || 'redis://localhost:6379');
    await redis.connect().catch(() => { });
    const acquireLock = async () => {
        try {
            const result = await redis.set('scheduler:lock', '1', 'EX', 10, 'NX');
            return result === 'OK';
        }
        catch {
            return false;
        }
    };
    const releaseLock = async () => {
        try {
            await redis.del('scheduler:lock');
        }
        catch { }
    };
    const processScheduledJobs = async () => {
        if (!(await acquireLock()))
            return;
        try {
            const now = new Date();
            const due = await prisma.scheduledJobDefinition.findMany({
                where: {
                    isPaused: false,
                    nextRunAt: { lte: now },
                },
                take: 50,
            });
            for (const def of due) {
                try {
                    const job = await prisma.job.findUnique({ where: { id: def.jobId } });
                    if (!job || (job.status !== 'SCHEDULED' && job.status !== 'QUEUED'))
                        continue;
                    await prisma.$transaction(async (tx) => {
                        await tx.job.update({
                            where: { id: def.jobId },
                            data: {
                                status: 'QUEUED',
                                runAfterAt: new Date(),
                            },
                        });
                        if (def.cronExpr) {
                            const next = computeNextCron(def.cronExpr, now, def.timezone);
                            await tx.scheduledJobDefinition.update({
                                where: { id: def.id },
                                data: {
                                    nextRunAt: next,
                                    lastRunAt: now,
                                    runCount: { increment: 1 },
                                },
                            });
                        }
                        else {
                            await tx.scheduledJobDefinition.update({
                                where: { id: def.id },
                                data: {
                                    lastRunAt: now,
                                    runCount: { increment: 1 },
                                },
                            });
                        }
                        await tx.jobLog.create({
                            data: {
                                jobId: def.jobId,
                                level: 'info',
                                message: `Job ${def.cronExpr ? 're-scheduled' : 'triggered'} by scheduler`,
                                meta: { nextRunAt: def.cronExpr ? undefined : null },
                            },
                        });
                    });
                }
                catch (e) {
                    app.log.error({ err: e, defId: def.id }, 'Failed to process scheduled job definition');
                }
            }
            const staleClaimed = await prisma.job.findMany({
                where: {
                    status: 'CLAIMED',
                    claimedAt: { lte: new Date(Date.now() - 5 * 60 * 1000) },
                },
                take: 25,
            });
            for (const job of staleClaimed) {
                try {
                    await prisma.job.update({
                        where: { id: job.id },
                        data: { status: 'QUEUED', claimedAt: null },
                    });
                    await prisma.jobLog.create({
                        data: { jobId: job.id, level: 'warn', message: 'Claim timeout — re-queued stale job' },
                    });
                }
                catch { }
            }
        }
        finally {
            await releaseLock();
        }
    };
    tickInterval = setInterval(processScheduledJobs, 5000);
    app.addHook('onClose', async () => {
        if (tickInterval)
            clearInterval(tickInterval);
        try {
            await redis.quit();
        }
        catch { }
    });
}
async function stopSchedulerTick() {
    if (tickInterval) {
        clearInterval(tickInterval);
        tickInterval = null;
    }
}
function computeNextCron(cronExpr, after, _timezone) {
    const next = new Date(after);
    next.setMinutes(next.getMinutes() + 1);
    next.setSeconds(0, 0);
    return next;
}
