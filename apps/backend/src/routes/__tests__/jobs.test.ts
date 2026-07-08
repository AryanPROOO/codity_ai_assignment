import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import dotenv from 'dotenv';
dotenv.config({ path: '.env' });

import Fastify, { FastifyInstance } from 'fastify';
import jwt from '@fastify/jwt';
import jobRoutes from '../jobs';

async function buildApp(): Promise<FastifyInstance> {
  const app = (await Fastify({ logger: false })) as FastifyInstance;
  await app.register(jwt, { secret: 'test-secret' });
  await app.register(jobRoutes, { prefix: '/api' });

  app.addHook('onRequest', async (req) => {
    (req as any).user = { sub: 'user-1', email: 'test@x.com' };
    (req as any).projectId = 'proj-1';
    (req as any).jwtVerify = async () => ({ sub: 'user-1', email: 'test@x.com' });
  });

  return app;
}

describe('Jobs routes', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns jobs list', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/jobs' });
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(JSON.parse(res.body))).toBe(true);
  });

  it('returns 400 without queueName', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/jobs',
      payload: { type: 'IMMEDIATE' },
    });
    expect(res.statusCode).toBe(400);
  });
});
