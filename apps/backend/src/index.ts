import { PrismaClient } from '@prisma/client';
import jwt from '@fastify/jwt';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import dotenv from 'dotenv';
import { ZodError } from 'zod';
import { startSchedulerTick } from './scheduler';
import authRoutes from './routes/auth.js';
import apiKeyRoutes from './routes/api-keys.js';
import projectRoutes from './routes/projects.js';
import queueRoutes from './routes/queues.js';
import jobRoutes from './routes/jobs.js';
import workerRoutes from './routes/workers.js';
import workerWsRoutes from './routes/worker-ws.js';
import dlqRoutes from './routes/dlq.js';

dotenv.config({ path: '.env' });

const PORT = Number(process.env.PORT) || 4000;

export async function buildApp() {
  const app: any = (await import('fastify')).default({
    logger: { level: 'info', transport: { target: 'pino-pretty' } },
  });
  const prisma = new PrismaClient();

  await app.register(cors, { origin: true });
  await app.register(rateLimit, { global: true, max: 200, timeWindow: '1 minute' });
  await app.register(jwt, {
    secret: process.env.JWT_SECRET || 'dev-secret-change-me',
    sign: { expiresIn: '7d' },
  });

  app.decorate('prisma', prisma);

  app.addHook('onReady', async () => {
    app.log.info('Server ready');
  });

  app.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }));

  app.register(authRoutes, { prefix: '/api/auth' });
  app.register(apiKeyRoutes, { prefix: '/api' });
  app.register(projectRoutes, { prefix: '/api/projects' });
  app.register(queueRoutes, { prefix: '/api' });
  app.register(jobRoutes, { prefix: '/api' });
  app.register(workerRoutes, { prefix: '/api' });
  app.register(workerWsRoutes, { prefix: '/api' });
  app.register(dlqRoutes, { prefix: '/api' });

  app.setErrorHandler((err: any, req: any, reply: any) => {
    req.log.error(err);
    if (err instanceof ZodError) {
      return reply.status(400).send({
        error: 'Validation failed',
        code: 'VALIDATION_ERROR',
        statusCode: 400,
        details: err.errors,
      });
    }
    const status = err.statusCode || 500;
    reply.status(status).send({
      error: err.message || 'Internal server error',
      code: err.code,
      statusCode: status,
    });
  });

  await startSchedulerTick(app);

  return app;
}

buildApp()
  .then((app) => app.listen({ port: PORT }))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
