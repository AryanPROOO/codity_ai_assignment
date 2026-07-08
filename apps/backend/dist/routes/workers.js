"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = workerRoutes;
const client_1 = require("@prisma/client");
const auth_js_1 = require("../middleware/auth.js");
const zod_1 = require("zod");
const prisma = new client_1.PrismaClient();
const RegisterWorkerSchema = zod_1.z.object({
    name: zod_1.z.string().min(1).max(255),
    host: zod_1.z.string().optional(),
    version: zod_1.z.string().optional(),
});
async function workerRoutes(app) {
    app.get('/workers', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const projectId = (0, auth_js_1.getProjectId)(req, reply);
        if (!projectId)
            return;
        const workers = await prisma.worker.findMany({
            where: { projectId },
            include: {
                heartbeats: { orderBy: { receivedAt: 'desc' }, take: 1 },
            },
            orderBy: { createdAt: 'desc' },
        });
        return workers;
    });
    app.get('/workers/:workerId', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const projectId = (0, auth_js_1.getProjectId)(req, reply);
        if (!projectId)
            return;
        const workerId = req.params.workerId;
        const worker = await prisma.worker.findFirst({
            where: { id: workerId, projectId },
            include: {
                heartbeats: { orderBy: { receivedAt: 'desc' }, take: 10 },
            },
        });
        if (!worker)
            return reply.status(404).send({ error: 'Worker not found', code: 'NOT_FOUND' });
        return worker;
    });
    app.post('/workers', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const projectId = (0, auth_js_1.getProjectId)(req, reply);
        if (!projectId)
            return;
        const data = RegisterWorkerSchema.parse(req.body);
        const worker = await prisma.worker.create({
            data: {
                projectId,
                name: data.name,
                host: data.host,
                version: data.version,
                status: 'idle',
            },
        });
        return reply.status(201).send(worker);
    });
    app.patch('/workers/:workerId/heartbeat', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const projectId = (0, auth_js_1.getProjectId)(req, reply);
        if (!projectId)
            return;
        const workerId = req.params.workerId;
        const body = req.body;
        const worker = await prisma.worker.findFirst({ where: { id: workerId, projectId } });
        if (!worker)
            return reply.status(404).send({ error: 'Worker not found', code: 'NOT_FOUND' });
        const updated = await prisma.worker.update({
            where: { id: workerId },
            data: {
                status: body.status ?? worker.status,
                activeJobs: body.activeJobs ?? worker.activeJobs,
                lastSeen: new Date(),
            },
        });
        await prisma.workerHeartbeat.create({
            data: {
                workerId: worker.id,
                status: body.status ?? worker.status,
                activeJobs: body.activeJobs ?? worker.activeJobs,
            },
        });
        return updated;
    });
    app.delete('/workers/:workerId', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const projectId = (0, auth_js_1.getProjectId)(req, reply);
        if (!projectId)
            return;
        const workerId = req.params.workerId;
        const worker = await prisma.worker.findFirst({ where: { id: workerId, projectId } });
        if (!worker)
            return reply.status(404).send({ error: 'Worker not found', code: 'NOT_FOUND' });
        await prisma.worker.delete({ where: { id: workerId } });
        return reply.status(204).send();
    });
}
