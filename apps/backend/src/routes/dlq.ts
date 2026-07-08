import { PrismaClient } from '@prisma/client';
import { requireAuth, getProjectId } from '../middleware/auth.js';

const prisma = new PrismaClient();

export default async function dlqRoutes(app: any) {
  app.get('/dlq', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    const projectId = getProjectId(req, reply) as string;
    const entries = await prisma.deadLetterQueueEntry.findMany({
      where: { projectId },
      include: { job: { include: { queue: { select: { name: true } } } } },
      orderBy: { failedAt: 'desc' },
      take: 100,
    });
    return entries;
  });

  app.post('/dlq/:entryId/retry', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    const projectId = getProjectId(req, reply) as string;
    const entryId = (req.params as any).entryId;
    const entry = await prisma.deadLetterQueueEntry.findFirst({
      where: { id: entryId, projectId },
    });
    if (!entry) return reply.status(404).send({ error: 'DLQ entry not found', code: 'NOT_FOUND' });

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
        result: {} as any,
      } as any,
    });
    return updated;
  });
}
