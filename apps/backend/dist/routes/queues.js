"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = queueRoutes;
const client_1 = require("@prisma/client");
const auth_js_1 = require("../middleware/auth.js");
const zod_1 = require("zod");
const prisma = new client_1.PrismaClient();
const CreateQueueSchema = zod_1.z.object({
    name: zod_1.z.string().min(1).max(255),
    description: zod_1.z.string().max(1000).optional(),
    priority: zod_1.z.number().int().min(0).default(0),
    maxConcurrency: zod_1.z.number().int().min(1).max(100).default(10),
    maxRetries: zod_1.z.number().int().min(0).max(20).default(3),
    retryDelayMs: zod_1.z.number().int().min(0).default(5000),
    retryStrategy: zod_1.z.enum(['FIXED', 'LINEAR', 'EXPONENTIAL']).default('FIXED'),
    maxBackoffMs: zod_1.z.number().int().min(0).default(60000),
});
async function queueRoutes(app) {
    app.get('/queues', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const user = (0, auth_js_1.getAuthUser)(req);
        const memberships = await prisma.membership.findMany({
            where: { userId: user.sub, projectId: { not: null } },
        });
        const projectIds = memberships.map((m) => m.projectId).filter(Boolean);
        const queues = (await prisma.queue.findMany({
            where: { projectId: { in: projectIds } },
            include: {
                _count: {
                    select: { jobs: { where: { status: { in: ['QUEUED', 'CLAIMED', 'RUNNING'] } } } },
                },
            },
            orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
        }));
        return queues.map((q) => ({
            ...q,
            pendingJobs: q._count.jobs,
        }));
    });
    app.post('/queues', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const user = (0, auth_js_1.getAuthUser)(req);
        const pid = (0, auth_js_1.getProjectId)(req, reply, undefined, { required: false });
        let projectId = pid;
        if (!projectId) {
            const memberships = await prisma.membership.findMany({
                where: { userId: user.sub, projectId: { not: null } },
            });
            if (memberships.length === 0)
                return reply.status(403).send({ error: 'No project membership found', code: 'FORBIDDEN' });
            projectId = memberships[0].projectId;
        }
        const data = CreateQueueSchema.parse(req.body);
        const queue = await prisma.queue.create({
            data: { ...data, projectId },
        });
        return reply.status(201).send(queue);
    });
    app.patch('/queues/:queueId', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const projectId = (0, auth_js_1.getProjectId)(req, reply);
        const queueId = req.params.queueId;
        const data = CreateQueueSchema.partial().parse(req.body);
        const queue = await prisma.queue.findFirst({ where: { id: queueId, projectId } });
        if (!queue)
            return reply.status(404).send({ error: 'Queue not found', code: 'NOT_FOUND' });
        const updated = await prisma.queue.update({
            where: { id: queueId },
            data,
        });
        return updated;
    });
    app.delete('/queues/:queueId', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const projectId = (0, auth_js_1.getProjectId)(req, reply);
        const queueId = req.params.queueId;
        await prisma.queue.deleteMany({ where: { id: queueId, projectId } });
        return reply.status(204).send();
    });
    app.post('/queues/:queueId/pause', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const projectId = (0, auth_js_1.getProjectId)(req, reply);
        const queueId = req.params.queueId;
        const queue = await prisma.queue.updateMany({
            where: { id: queueId, projectId },
            data: { isPaused: true },
        });
        if (queue.count === 0)
            return reply.status(404).send({ error: 'Queue not found', code: 'NOT_FOUND' });
        return { message: 'Queue paused' };
    });
    app.post('/queues/:queueId/resume', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const projectId = (0, auth_js_1.getProjectId)(req, reply);
        const queueId = req.params.queueId;
        const queue = await prisma.queue.updateMany({
            where: { id: queueId, projectId },
            data: { isPaused: false },
        });
        if (queue.count === 0)
            return reply.status(404).send({ error: 'Queue not found', code: 'NOT_FOUND' });
        return { message: 'Queue resumed' };
    });
}
