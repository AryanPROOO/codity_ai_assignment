"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = membershipRoutes;
const client_1 = require("@prisma/client");
const auth_js_1 = require("../middleware/auth.js");
const zod_1 = require("zod");
const prisma = new client_1.PrismaClient();
const InviteSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    orgId: zod_1.z.string(),
    projectId: zod_1.z.string().optional(),
    role: zod_1.z.enum(['OWNER', 'ADMIN', 'MEMBER', 'VIEWER']).default('MEMBER'),
});
async function membershipRoutes(app) {
    app.get('/memberships', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const user = (0, auth_js_1.getAuthUser)(req);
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
    app.post('/memberships', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const data = InviteSchema.parse(req.body);
        const user = (0, auth_js_1.getAuthUser)(req);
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
