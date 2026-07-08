import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import jwt from '@fastify/jwt';
import { z } from 'zod';

const prisma = new PrismaClient();

const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1).max(255),
  orgName: z.string().min(1).max(255),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

export default async function authRoutes(app: FastifyInstance) {
  app.post('/register', async (req: FastifyRequest, reply: FastifyReply) => {
    const data = RegisterSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing)
      return reply.status(409).send({ error: 'Email already registered', code: 'EMAIL_EXISTS' });

    const passwordHash = await bcrypt.hash(data.password, 12);

    const user = await prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        name: data.name,
      },
    });

    const slug = data.orgName.toLowerCase().replace(/[^a-z0-9-]/g, '-');
    const org = await prisma.organization.create({
      data: {
        name: data.orgName,
        slug,
      },
    });

    await prisma.membership.create({
      data: {
        userId: user.id,
        orgId: org.id,
        role: 'OWNER',
      },
    });

    const projectSlug = 'default';
    const project = await prisma.project.create({
      data: {
        name: 'Default Project',
        slug: projectSlug,
        orgId: org.id,
      },
    });

    await prisma.membership.create({
      data: {
        userId: user.id,
        orgId: org.id,
        projectId: project.id,
        role: 'ADMIN',
      },
    });

    const token = app.jwt.sign({ sub: user.id, email: user.email });
    return reply
      .status(201)
      .send({ token, user: { id: user.id, email: user.email, name: user.name } });
  });

  app.post('/login', async (req: FastifyRequest, reply: FastifyReply) => {
    const data = LoginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: data.email } });
    if (!user)
      return reply.status(401).send({ error: 'Invalid credentials', code: 'INVALID_CREDENTIALS' });

    const valid = await bcrypt.compare(data.password, user.passwordHash);
    if (!valid)
      return reply.status(401).send({ error: 'Invalid credentials', code: 'INVALID_CREDENTIALS' });

    const token = app.jwt.sign({ sub: user.id, email: user.email });
    return reply
      .status(200)
      .send({ token, user: { id: user.id, email: user.email, name: user.name } });
  });

  app.get(
    '/me',
    {
      preHandler: async (req) => {
        await (req as FastifyRequest & { jwtVerify: () => Promise<void> }).jwtVerify();
      },
    },
    async (req, reply: FastifyReply) => {
      const { sub } = req.user as { sub: string };
      const user = await prisma.user.findUnique({
        where: { id: sub },
        select: { id: true, email: true, name: true, createdAt: true },
      });
      if (!user) return reply.status(404).send({ error: 'Not found', code: 'NOT_FOUND' });
      return reply.status(200).send(user);
    }
  );
}
