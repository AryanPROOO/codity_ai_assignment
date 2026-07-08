import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient, Role } from '@prisma/client';
import { requireAuth, getAuthUser } from '../middleware/auth.js';
import { z } from 'zod';

const prisma = new PrismaClient();

const InviteSchema = z.object({
  email: z.string().email(),
  orgId: z.string(),
  projectId: z.string().optional(),
  role: z.enum(['OWNER', 'ADMIN', 'MEMBER', 'VIEWER']).default('MEMBER'),
});

export default async function membershipRoutes(app: FastifyInstance) {
  app.get('/memberships', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    const user = getAuthUser(req as any);
    const memberships = await prisma.membership.findMany({
      where: { userId: user.sub },
      include: {
        org: true,
        project: true,
        user: { select: { id: true, email: true, name: true } },
      },
    });
    return memberships;
  });

  app.post('/memberships', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    const data = InviteSchema.parse(req.body);
    const user = getAuthUser(req as any);

    const senderMembership = await prisma.membership.findFirst({
      where: { userId: user.sub, orgId: data.orgId, role: { in: ['OWNER', 'ADMIN'] } },
    });
    if (!senderMembership) {
      return reply
        .status(403)
        .send({ error: 'Must be OWNER or ADMIN to invite', code: 'FORBIDDEN' });
    }

    if (data.projectId) {
      const projectMembership = await prisma.membership.findFirst({
        where: { userId: user.sub, projectId: data.projectId, role: { in: ['OWNER', 'ADMIN'] } },
      });
      if (!projectMembership) {
        return reply
          .status(403)
          .send({ error: 'Must be OWNER or ADMIN in project to invite', code: 'FORBIDDEN' });
      }
    }

    const targetUser = await prisma.user.findUnique({ where: { email: data.email } });
    if (!targetUser) {
      return reply.status(404).send({ error: 'User not found', code: 'NOT_FOUND' });
    }

    const existing = await prisma.membership.findFirst({
      where: { userId: targetUser.id, orgId: data.orgId, projectId: data.projectId },
    });
    if (existing) {
      return reply.status(409).send({ error: 'Membership already exists', code: 'CONFLICT' });
    }

    const membership = await prisma.membership.create({
      data: {
        userId: targetUser.id,
        orgId: data.orgId,
        projectId: data.projectId,
        role: data.role,
      },
      include: { org: true, project: true, user: true },
    });

    return reply.status(201).send(membership);
  });
}
