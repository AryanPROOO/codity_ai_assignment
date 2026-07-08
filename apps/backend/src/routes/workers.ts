import { PrismaClient } from '@prisma/client';
import { requireAuth, getAuthUser, getProjectId } from '../middleware/auth.js';
import { z } from 'zod';

const prisma = new PrismaClient();

const RegisterWorkerSchema = z.object({
  name: z.string().min(1).max(255),
  host: z.string().optional(),
  version: z.string().optional(),
});

export default async function workerRoutes(app: any) {
  app.get('/workers', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    const projectId = getProjectId(req, reply);
    if (!projectId) return;
    const workers = await prisma.worker.findMany({
      where: { projectId },
      include: {
        heartbeats: { orderBy: { receivedAt: 'desc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
    });
    return workers;
  });

  app.get('/workers/:workerId', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    const projectId = getProjectId(req, reply);
    if (!projectId) return;
    const workerId = (req.params as any).workerId;
    const worker = await prisma.worker.findFirst({
      where: { id: workerId, projectId },
      include: {
        heartbeats: { orderBy: { receivedAt: 'desc' }, take: 10 },
      },
    });
    if (!worker) return reply.status(404).send({ error: 'Worker not found', code: 'NOT_FOUND' });
    return worker;
  });

  app.post('/workers', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    const projectId = getProjectId(req, reply);
    if (!projectId) return;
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

  app.patch(
    '/workers/:workerId/heartbeat',
    { preHandler: [requireAuth] },
    async (req: any, reply: any) => {
      const projectId = getProjectId(req, reply);
      if (!projectId) return;
      const workerId = (req.params as any).workerId;
      const body = req.body as { status?: string; activeJobs?: number };
      const worker = await prisma.worker.findFirst({ where: { id: workerId, projectId } });
      if (!worker) return reply.status(404).send({ error: 'Worker not found', code: 'NOT_FOUND' });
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
    }
  );

  app.delete('/workers/:workerId', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    const projectId = getProjectId(req, reply);
    if (!projectId) return;
    const workerId = (req.params as any).workerId;
    const worker = await prisma.worker.findFirst({ where: { id: workerId, projectId } });
    if (!worker) return reply.status(404).send({ error: 'Worker not found', code: 'NOT_FOUND' });
    await prisma.worker.delete({ where: { id: workerId } });
    return reply.status(204).send();
  });
}
