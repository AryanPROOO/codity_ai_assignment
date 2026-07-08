"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = jobRoutes;
const client_1 = require("@prisma/client");
const auth_js_1 = require("../middleware/auth.js");
const shared_1 = require("@scheduler/shared");
const prisma = new client_1.PrismaClient();
function calcNextRetryDelay(attempt, strategy, baseDelay, maxBackoff) {
    if (strategy === 'FIXED')
        return baseDelay;
    let delay = baseDelay;
    if (strategy === 'LINEAR')
        delay = baseDelay * (attempt + 1);
    if (strategy === 'EXPONENTIAL')
        delay = baseDelay * Math.pow(2, attempt);
    return Math.min(delay, maxBackoff);
}
async function enqueueJob(projectId, queueId, input, createdBy) {
    const now = new Date();
    let runAfterAt;
    let scheduledAtVal;
    if (input.type === 'DELAYED') {
        const delayMs = input.delayMs || 0;
        runAfterAt = new Date(now.getTime() + delayMs);
        return prisma.job.create({
            data: {
                projectId,
                queueId,
                type: 'DELAYED',
                priority: input.priority || 0,
                payload: input.payload || { message: input.message },
                maxRetries: input.maxRetries || 3,
                retryDelayMs: input.retryDelayMs || 5000,
                retryStrategy: input.retryStrategy || 'FIXED',
                maxBackoffMs: input.maxBackoffMs || 60000,
                runAfterAt,
                createdBy,
            },
        });
    }
    if (input.type === 'SCHEDULED') {
        scheduledAtVal = new Date(input.scheduledAt);
        const jobData = {
            projectId,
            queueId,
            type: 'SCHEDULED',
            priority: input.priority || 0,
            payload: input.payload || { message: 'Scheduled job for ' + scheduledAtVal.toISOString() },
            maxRetries: input.maxRetries || 3,
            retryDelayMs: input.retryDelayMs || 5000,
            retryStrategy: input.retryStrategy || 'FIXED',
            maxBackoffMs: input.maxBackoffMs || 60000,
            scheduledAt: scheduledAtVal,
            runAfterAt: scheduledAtVal,
            createdBy,
        };
        const job = await prisma.job.create({ data: jobData });
        const defData = { jobId: job.id, nextRunAt: scheduledAtVal };
        await prisma.scheduledJobDefinition.create({ data: defData });
        return job;
    }
    if (input.type === 'CRON' && input.cronExpr) {
        const jobData = {
            projectId,
            queueId,
            type: 'CRON',
            status: 'SCHEDULED',
            priority: input.priority || 0,
            payload: input.payload || { message: `Cron job ${input.cronExpr}` },
            maxRetries: input.maxRetries || 3,
            retryDelayMs: input.retryDelayMs || 5000,
            retryStrategy: input.retryStrategy || 'FIXED',
            maxBackoffMs: input.maxBackoffMs || 60000,
            runAfterAt: new Date(),
            createdBy,
        };
        const job = await prisma.job.create({ data: jobData });
        const nextRunAt = new Date();
        nextRunAt.setMinutes(nextRunAt.getMinutes() + 1);
        nextRunAt.setSeconds(0, 0);
        const defData = { jobId: job.id, cronExpr: input.cronExpr, nextRunAt };
        await prisma.scheduledJobDefinition.create({ data: defData });
        return job;
    }
    return prisma.job.create({
        data: {
            projectId,
            queueId,
            type: 'IMMEDIATE',
            priority: input.priority || 0,
            payload: input.payload || { message: input.message },
            maxRetries: input.maxRetries || 3,
            retryDelayMs: input.retryDelayMs || 5000,
            retryStrategy: input.retryStrategy || 'FIXED',
            maxBackoffMs: input.maxBackoffMs || 60000,
            createdBy,
        },
    });
}
async function jobRoutes(app) {
    app.get('/jobs', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const user = (0, auth_js_1.getAuthUser)(req);
        const { status, queueId, type, limit = 50, cursor } = req.query;
        let projectId = req.projectId;
        if (!projectId) {
            const memberships = await prisma.membership.findMany({
                where: { userId: user.sub, projectId: { not: null } },
            });
            if (memberships.length === 0)
                return [];
            projectId = memberships[0].projectId || memberships[0].projectId;
        }
        const where = { projectId };
        if (status)
            where.status = status;
        if (queueId)
            where.queueId = queueId;
        if (type)
            where.type = type;
        const jobs = await prisma.job.findMany({
            where,
            take: Number(limit),
            skip: cursor ? 1 : 0,
            cursor: cursor ? { id: cursor } : undefined,
            orderBy: { createdAt: 'desc' },
            include: {
                queue: { select: { id: true, name: true } },
                creator: { select: { id: true, name: true, email: true } },
                executions: { take: 1, orderBy: { startedAt: 'desc' } },
            },
        });
        return jobs;
    });
    app.get('/jobs/:jobId', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const jobId = req.params.jobId;
        const job = await prisma.job.findUnique({
            where: { id: jobId },
            include: {
                queue: true,
                creator: { select: { id: true, name: true, email: true } },
                executions: { orderBy: { attempt: 'desc' }, take: 10 },
                retryHistory: { orderBy: { retriedAt: 'desc' }, take: 10 },
            },
        });
        if (!job)
            return reply.status(404).send({ error: 'Job not found', code: 'NOT_FOUND' });
        return job;
    });
    app.post('/jobs', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const user = (0, auth_js_1.getAuthUser)(req);
        const payload = req.body;
        const queueName = payload.queueName;
        if (!queueName)
            return reply.status(400).send({ error: 'queueName is required', code: 'BAD_REQUEST' });
        let projectId = req.projectId;
        if (!projectId) {
            const memberships = await prisma.membership.findMany({
                where: { userId: user.sub, projectId: { not: null } },
            });
            if (memberships.length === 0)
                return reply.status(403).send({ error: 'No project membership found', code: 'FORBIDDEN' });
            projectId = memberships[0].projectId;
        }
        const queue = await prisma.queue.findFirst({ where: { projectId, name: queueName } });
        if (!queue)
            return reply.status(404).send({ error: 'Queue not found', code: 'NOT_FOUND' });
        let result;
        if (payload.type === 'BATCH' && payload.batchJobs) {
            const results = [];
            for (const batchItem of payload.batchJobs) {
                const input = {
                    type: 'IMMEDIATE',
                    priority: batchItem.priority ?? 0,
                    payload: { ...(payload.payload ?? {}), ...(batchItem.payload ?? {}) },
                    maxRetries: payload.maxRetries ?? 3,
                    retryDelayMs: payload.retryDelayMs ?? 5000,
                    retryStrategy: payload.retryStrategy ?? 'FIXED',
                    maxBackoffMs: payload.maxBackoffMs ?? 60000,
                };
                const job = await enqueueJob(projectId, queue.id, input, user.sub);
                results.push(job);
            }
            result = results;
        }
        else {
            const validated = shared_1.CreateJobSchema.parse(payload);
            result = await enqueueJob(projectId, queue.id, { ...validated, queueName: undefined }, user.sub);
        }
        return reply.status(201).send(result);
    });
    app.delete('/jobs/:jobId', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const jobId = req.params.jobId;
        const job = await prisma.job.findUnique({
            where: { id: jobId },
            select: { status: true, projectId: true },
        });
        if (!job)
            return reply.status(404).send({ error: 'Job not found', code: 'NOT_FOUND' });
        if (!['QUEUED', 'CLAIMED', 'SCHEDULED'].includes(job.status)) {
            return reply
                .status(409)
                .send({ error: 'Job cannot be deleted in its current state', code: 'CONFLICT' });
        }
        await prisma.job.delete({ where: { id: jobId } });
        return reply.status(204).send();
    });
    app.post('/jobs/:jobId/retry', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const jobId = req.params.jobId;
        const { maxRetries } = req.body;
        const job = await prisma.job.findUnique({ where: { id: jobId } });
        if (!job)
            return reply.status(404).send({ error: 'Job not found', code: 'NOT_FOUND' });
        if (!['FAILED', 'CANCELLED'].includes(job.status)) {
            return reply
                .status(409)
                .send({ error: 'Job can only be retried from FAILED/CANCELLED state', code: 'CONFLICT' });
        }
        const dlq = await prisma.deadLetterQueueEntry.findUnique({ where: { jobId } });
        if (dlq)
            await prisma.deadLetterQueueEntry.delete({ where: { jobId } });
        const updated = await prisma.job.update({
            where: { id: jobId },
            data: {
                status: 'QUEUED',
                retriesUsed: 0,
                claimedAt: null,
                startedAt: null,
                finishedAt: null,
                cancelledAt: null,
                errorCode: null,
                errorMessage: null,
                errorStack: null,
                result: {},
                maxRetries: maxRetries || job.maxRetries,
            },
        });
        return updated;
    });
    app.post('/jobs/:jobId/cancel', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const jobId = req.params.jobId;
        const job = await prisma.job.update({
            where: { id: jobId },
            data: { status: 'CANCELLED', cancelledAt: new Date() },
        });
        return job;
    });
    app.get('/jobs/:jobId/executions', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const jobId = req.params.jobId;
        const executions = await prisma.jobExecution.findMany({
            where: { jobId },
            orderBy: { attempt: 'desc' },
        });
        return executions;
    });
    app.get('/jobs/:jobId/logs', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const jobId = req.params.jobId;
        const logs = await prisma.jobLog.findMany({
            where: { jobId },
            orderBy: { createdAt: 'asc' },
        });
        return logs;
    });
}
