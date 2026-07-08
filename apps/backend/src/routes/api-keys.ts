import { PrismaClient } from '@prisma/client';
import crypto from 'node:crypto';
import { requireAuth, getProjectId } from '../middleware/auth.js';
import { ApiKeySchema } from '@scheduler/shared';

const prisma = new PrismaClient();

export default async function apiKeyRoutes(app: any) {
  app.get('/api-keys', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    const projectId = getProjectId(req, reply) as string;
    const keys = await prisma.projectApiKey.findMany({
      where: { projectId },
      select: {
        id: true,
        prefix: true,
        name: true,
        lastUsedAt: true,
        expiresAt: true,
        createdAt: true,
      },
    });
    return keys;
  });

  app.post('/api-keys', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    const projectId = getProjectId(req, reply) as string;
    const data = ApiKeySchema.parse(req.body);

    const fullKey = 'sk_' + crypto.randomBytes(24).toString('hex');
    const keyHash = crypto.createHash('sha256').update(fullKey).digest('hex');
    const prefix = fullKey.slice(0, 12);

    const record = await prisma.projectApiKey.create({
      data: {
        keyHash,
        prefix,
        name: data.name,
        projectId,
        expiresAt: data.expiresAt || null,
      },
      select: { id: true, prefix: true, name: true, expiresAt: true, createdAt: true },
    });

    return reply.status(201).send({ ...record, key: fullKey });
  });

  app.delete('/api-keys/:keyId', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    const projectId = getProjectId(req, reply) as string;
    const keyId = (req.params as any).keyId;
    await prisma.projectApiKey.deleteMany({ where: { id: keyId, projectId } });
    return reply.status(204).send();
  });
}
