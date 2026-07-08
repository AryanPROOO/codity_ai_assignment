"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = dlqRoutes;
const client_1 = require("@prisma/client");
const auth_js_1 = require("../middleware/auth.js");
const prisma = new client_1.PrismaClient();
async function dlqRoutes(app) {
    app.get('/dlq', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const projectId = (0, auth_js_1.getProjectId)(req, reply);
        const entries = await prisma.deadLetterQueueEntry.findMany({
            where: { projectId },
            include: { job: { include: { queue: { select: { name: true } } } } },
            orderBy: { failedAt: 'desc' },
            take: 100,
        });
        return entries;
    });
    app.post('/dlq/:entryId/retry', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const projectId = (0, auth_js_1.getProjectId)(req, reply);
        const entryId = req.params.entryId;
        const entry = await prisma.deadLetterQueueEntry.findFirst({
            where: { id: entryId, projectId },
        });
        if (!entry)
            return reply.status(404).send({ error: 'DLQ entry not found', code: 'NOT_FOUND' });
        await prisma.deadLetterQueueEntry.delete({ where: { id: entryId } });
        const updated = await prisma.job.update({
            where: { id: entry.jobId },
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
            },
        });
        return updated;
    });
}
