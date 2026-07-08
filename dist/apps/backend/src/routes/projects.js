"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = projectRoutes;
const client_1 = require("@prisma/client");
const auth_js_1 = require("../middleware/auth.js");
const prisma = new client_1.PrismaClient();
async function projectRoutes(app) {
    app.get('/projects', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const user = (0, auth_js_1.getAuthUser)(req);
        const memberships = await prisma.membership.findMany({
            where: { userId: user.sub, projectId: { not: null } },
            include: {
                project: true,
                org: true,
            },
        });
        return memberships.map((m) => ({
            id: m.project.id,
            name: m.project.name,
            slug: m.project.slug,
            orgId: m.org.id,
            orgName: m.org.name,
            role: m.role,
            createdAt: m.project.createdAt,
        }));
    });
    app.post('/projects', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const user = (0, auth_js_1.getAuthUser)(req);
        const { name, orgId } = req.body;
        const memberships = await prisma.membership.findFirst({
            where: { userId: user.sub, orgId: orgId || undefined },
        });
        if (!memberships && !orgId)
            return reply
                .status(400)
                .send({ error: 'orgId required for new project', code: 'BAD_REQUEST' });
        const targetOrgId = orgId || memberships.orgId;
        const org = await prisma.organization.findUnique({ where: { id: targetOrgId } });
        if (!org)
            return reply.status(404).send({ error: 'Organization not found', code: 'NOT_FOUND' });
        const slug = name.toLowerCase().replace(/[^a-z0-9-]/g, '-');
        const project = await prisma.project.create({
            data: {
                name,
                slug,
                orgId: targetOrgId,
                members: { create: { userId: user.sub, orgId: targetOrgId, role: 'ADMIN' } },
            },
        });
        return reply.status(201).send(project);
    });
    app.get('/projects/:projectId', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const user = (0, auth_js_1.getAuthUser)(req);
        const projectId = req.params.projectId;
        const membership = await prisma.membership.findFirst({
            where: { userId: user.sub, projectId },
            include: { project: true },
        });
        if (!membership)
            return reply.status(404).send({ error: 'Project not found', code: 'NOT_FOUND' });
        return membership.project;
    });
}
