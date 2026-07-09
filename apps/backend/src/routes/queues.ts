import { FastifyInstance, FastifyReply } from 'fastify';
import { PrismaClient, Membership } from '@prisma/client';
import { requireAuth, getAuthUser, getProjectId } from '../middleware/auth.js';
import { z } from 'zod';

const prisma = new PrismaClient();

const CreateQueueSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(1000).optional(),
  priority: z.number().int().min(0).default(0),
  maxConcurrency: z.number().int().min(1).max(100).default(10),
  maxRetries: z.number().int().min(0).max(20).default(3),
  retryDelayMs: z.number().int().min(0).default(5000),
  retryStrategy: z.enum(['FIXED', 'LINEAR', 'EXPONENTIAL']).default('FIXED'),
  maxBackoffMs: z.number().int().min(0).default(60000),
});

export default async function queueRoutes(app: FastifyInstance) {
  app.get('/queues', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    const user = getAuthUser(req);
    const memberships = await prisma.membership.findMany({
      where: { userId: user.sub, projectId: { not: null } },
    });
    const projectIds = memberships.map((m: Membership) => m.projectId).filter(Boolean) as string[];

    const queues = (await prisma.queue.findMany({
      where: { projectId: { in: projectIds } },
      include: {
        _count: {
          select: { jobs: { where: { status: { in: ['QUEUED', 'CLAIMED', 'RUNNING'] } } } },
        },
      },
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
    })) as any[];

    return queues.map((q: any) => ({
      ...q,
      pendingJobs: q._count.jobs,
    }));
  });

  app.post('/queues', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    const user = getAuthUser(req);
    const pid = getProjectId(req, reply, undefined, { required: false });
    let projectId = pid;
    if (!projectId) {
      const memberships = await prisma.membership.findMany({
        where: { userId: user.sub, projectId: { not: null } },
      });
      if (memberships.length === 0)
        return reply.status(403).send({ error: 'No project membership found', code: 'FORBIDDEN' });
      projectId = memberships[0].projectId as string;
    }
    const data = CreateQueueSchema.parse(req.body);

    const queue = await prisma.queue.create({
      data: { ...data, projectId },
    });

    return reply.status(201).send(queue);
  });

  app.patch('/queues/:queueId', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    const projectId = getProjectId(req, reply) as string;
    const queueId = (req.params as any).queueId;
    const data = CreateQueueSchema.partial().parse(req.body);

    const queue = await prisma.queue.findFirst({ where: { id: queueId, projectId } });
    if (!queue) return reply.status(404).send({ error: 'Queue not found', code: 'NOT_FOUND' });

    const updated = await prisma.queue.update({
      where: { id: queueId },
      data,
    });

    return updated;
  });

  app.delete('/queues/:queueId', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    const projectId = getProjectId(req, reply) as string;
    const queueId = (req.params as any).queueId;
    await prisma.queue.deleteMany({ where: { id: queueId, projectId } });
    return reply.status(204).send();
  });

  app.post(
    '/queues/:queueId/pause',
    { preHandler: [requireAuth] },
    async (req: any, reply: any) => {
      const projectId = getProjectId(req, reply) as string;
      const queueId = (req.params as any).queueId;
      const queue = await prisma.queue.updateMany({
        where: { id: queueId, projectId },
        data: { isPaused: true },
      });
      if (queue.count === 0)
        return reply.status(404).send({ error: 'Queue not found', code: 'NOT_FOUND' });
      return { message: 'Queue paused' };
    }
  );

  app.post(
    '/queues/:queueId/resume',
    { preHandler: [requireAuth] },
    async (req: any, reply: any) => {
      const projectId = getProjectId(req, reply) as string;
      const queueId = (req.params as any).queueId;
      const queue = await prisma.queue.updateMany({
        where: { id: queueId, projectId },
        data: { isPaused: false },
      });
      if (queue.count === 0)
        return reply.status(404).send({ error: 'Queue not found', code: 'NOT_FOUND' });
      return { message: 'Queue resumed' };
    }
  );
}
