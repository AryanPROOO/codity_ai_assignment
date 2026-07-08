import { FastifyReply } from 'fastify';
import jwt from '@fastify/jwt';

type AuthRequest = Record<string, any>;

export async function requireAuth(req: AuthRequest, reply: FastifyReply) {
  try {
    await req.jwtVerify();
    const decoded = req.user as { sub: string; email: string };
    (req as any).user = decoded;
  } catch {
    return reply.status(401).send({ error: 'Unauthorized', code: 'UNAUTHORIZED' });
  }
}

export async function requirePrisma(req: AuthRequest, reply: FastifyReply) {
  const authResult = await requireAuth(req, reply);
  if (authResult) return authResult;
  const membership = await (req.server as any).prisma.membership.findFirst({
    where: { userId: (req as any).user.sub, projectId: (req as any).projectId },
  });
  if (!membership) return reply.status(403).send({ error: 'Forbidden', code: 'FORBIDDEN' });
}

export function getAuthUser(req: AuthRequest) {
  return (req as any).user;
}

export function getProjectId(
  req: AuthRequest,
  reply: FastifyReply,
  params?: { projectId?: string },
  options?: { required?: boolean }
): string | undefined {
  const pid = (req.headers['x-project-id'] as string) || (params && params.projectId);
  if (!pid) {
    if (options?.required !== false) {
      reply.status(400).send({ error: 'Missing x-project-id header', code: 'BAD_REQUEST' });
    }
    return undefined;
  }
  (req as any).projectId = pid;
  return pid;
}
