"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.claimJob = claimJob;
exports.markJobRunning = markJobRunning;
exports.completeJob = completeJob;
exports.claimAndRun = claimAndRun;
const pino_1 = __importDefault(require("pino"));
const logger = (0, pino_1.default)({ name: 'executor' });
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
function calcNextRetryDelay(attempt, strategy, baseDelay, maxBackoff) {
    if (strategy === 'FIXED')
        return baseDelay;
    let delay = baseDelay;
    if (strategy === 'LINEAR')
        delay = baseDelay * attempt;
    if (strategy === 'EXPONENTIAL')
        delay = baseDelay * Math.pow(2, attempt - 1);
    return Math.min(delay, maxBackoff);
}
async function claimJob(prisma, projectId, queueId, workerId, workerHost) {
    const result = await prisma.$queryRaw `
    WITH next_job AS (
      SELECT "id"
      FROM "jobs"
      WHERE "projectId" = ${projectId}
        AND "queueId" = ${queueId}
        AND "status" = 'QUEUED'
        AND ("runAfterAt" IS NULL OR "runAfterAt" <= NOW())
      ORDER BY "priority" DESC, "createdAt" ASC
      LIMIT 1
      FOR UPDATE SKIP LOCKED
    )
    UPDATE "jobs"
    SET "status" = 'CLAIMED',
        "claimedAt" = NOW(),
        "updatedAt" = NOW()
    WHERE "id" = (SELECT "id" FROM next_job)
    RETURNING *
  `;
    const job = result[0];
    if (!job)
        return null;
    await prisma.jobExecution.create({
        data: {
            jobId: job.id,
            attempt: (job.retriesUsed || 0) + 1,
            workerId,
            workerHost,
            status: 'claimed',
            input: job.payload,
        },
    });
    return job;
}
async function markJobRunning(prisma, projectId, jobId, workerId) {
    await prisma.job.updateMany({
        where: { id: jobId, status: 'CLAIMED', projectId },
        data: {
            status: 'RUNNING',
            startedAt: new Date(),
            updatedAt: new Date(),
        },
    });
    await prisma.jobExecution.updateMany({
        where: { jobId, workerId, status: 'claimed' },
        data: { status: 'running', startedAt: new Date() },
    });
}
async function completeJob(prisma, projectId, jobId, status, workerId, result, errorCode, errorMessage, errorStack) {
    await prisma.$transaction(async (tx) => {
        const job = await tx.job.findUnique({ where: { id: jobId } });
        if (!job || job.projectId !== projectId)
            return;
        if (status === 'completed') {
            await tx.job.update({
                where: { id: jobId },
                data: { status: 'COMPLETED', result: result ?? {}, finishedAt: new Date() },
            });
            const startedAt = job.startedAt?.getTime() || Date.now();
            await tx.jobExecution.updateMany({
                where: { jobId, workerId, status: { not: 'completed' } },
                data: {
                    status: 'completed',
                    result: result ?? {},
                    finishedAt: new Date(),
                    durationMs: Date.now() - startedAt,
                },
            });
        }
        else {
            const shouldRetry = (job.retriesUsed || 0) < job.maxRetries;
            const nextRetryDelay = calcNextRetryDelay((job.retriesUsed || 0) + 1, job.retryStrategy, job.retryDelayMs, job.maxBackoffMs);
            if (shouldRetry) {
                await tx.job.update({
                    where: { id: jobId },
                    data: {
                        status: 'QUEUED',
                        retriesUsed: { increment: 1 },
                        runAfterAt: new Date(Date.now() + nextRetryDelay),
                        errorCode: errorCode || null,
                        errorMessage: errorMessage || null,
                        errorStack: errorStack || null,
                    },
                });
                await tx.retryHistory.create({
                    data: {
                        jobId,
                        attemptNumber: (job.retriesUsed || 0) + 1,
                        previousStatus: job.status,
                        newStatus: 'QUEUED',
                        errorCode: errorCode || null,
                        errorMessage: errorMessage || null,
                        retryDelayMs: nextRetryDelay,
                    },
                });
            }
            else {
                await tx.job.update({
                    where: { id: jobId },
                    data: {
                        status: 'FAILED',
                        errorCode,
                        errorMessage,
                        errorStack,
                        result: result ?? null,
                        finishedAt: new Date(),
                    },
                });
                await tx.deadLetterQueueEntry.create({
                    data: {
                        jobId,
                        originalJobId: jobId,
                        queueId: job.queueId,
                        projectId,
                        reason: errorMessage || 'Max retries exceeded',
                        payload: job.payload,
                        result: result ?? null,
                        errorCode,
                        errorMessage: errorMessage || null,
                        errorStack: errorStack || null,
                        retriesUsed: job.retriesUsed + 1,
                    },
                });
            }
            await tx.jobExecution.updateMany({
                where: { jobId, workerId, status: { not: 'completed' } },
                data: { status, errorCode, errorMessage, errorStack, finishedAt: new Date() },
            });
        }
    });
}
async function claimAndRun(prisma, projectId, queueIds, workerId, workerHost, onActiveChange) {
    const claimedJobs = [];
    for (const queueId of queueIds) {
        const job = await claimJob(prisma, projectId, queueId, workerId, workerHost);
        if (job) {
            claimedJobs.push({ job, queueId });
        }
    }
    if (claimedJobs.length === 0)
        return;
    const executions = claimedJobs.map(async ({ job, queueId }) => {
        try {
            onActiveChange?.(1);
            await markJobRunning(prisma, projectId, job.id, workerId);
            const payload = job.payload;
            const complexity = (payload?.complexity || 'medium');
            const sleepMs = complexity === 'high' ? 2000 : complexity === 'low' ? 500 : 1000;
            logger.info({ jobId: job.id, queueId, complexity }, 'Executing job');
            await sleep(sleepMs);
            await completeJob(prisma, projectId, job.id, 'completed', workerId, {
                executedAt: new Date().toISOString(),
            });
            logger.info({ jobId: job.id }, 'Job completed');
        }
        catch (error) {
            logger.error({ jobId: job.id, queueId, error }, 'Job execution failed');
            try {
                await completeJob(prisma, projectId, job.id, 'failed', workerId, null, 'EXECUTION_ERROR', error instanceof Error ? error.message : 'Unknown error', error instanceof Error ? error.stack : undefined);
            }
            catch (completeError) {
                logger.error({ jobId: job.id, error: completeError }, 'Failed to mark job as failed');
            }
        }
        finally {
            onActiveChange?.(-1);
        }
    });
    await Promise.all(executions);
}
