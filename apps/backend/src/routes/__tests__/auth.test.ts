import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import dotenv from 'dotenv';
dotenv.config({ path: '.env' });

import Fastify, { FastifyInstance } from 'fastify';
import jwt from '@fastify/jwt';
import authRoutes from '../auth';

async function buildApp(): Promise<FastifyInstance> {
  const app = (await Fastify({ logger: false })) as FastifyInstance;
  await app.register(jwt, { secret: 'test-secret' });
  await app.register(authRoutes);
  return app;
}

describe('Auth routes', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects invalid login credentials', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/login',
      payload: { email: 'nope@x.com', password: 'wrong' },
    });
    expect(res.statusCode).toBe(401);
  });

  it('registers a user with unique org', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/register',
      payload: {
        email: `test-${Date.now()}@x.com`,
        password: 'password123',
        name: 'Test',
        orgName: `UniqueOrg-${Date.now()}`,
      },
    });
    expect(res.statusCode).toBe(201);
    const body = JSON.parse(res.body);
    expect(body).toHaveProperty('token');
    expect(body.user.email).toContain('@x.com');
  });
});
