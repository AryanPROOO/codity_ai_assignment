"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = authRoutes;
const client_1 = require("@prisma/client");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const zod_1 = require("zod");
const prisma = new client_1.PrismaClient();
const RegisterSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(8),
    name: zod_1.z.string().min(1).max(255),
    orgName: zod_1.z.string().min(1).max(255),
});
const LoginSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string(),
});
async function authRoutes(app) {
    app.post('/register', async (req, reply) => {
        const data = RegisterSchema.parse(req.body);
        const existing = await prisma.user.findUnique({ where: { email: data.email } });
        if (existing)
            return reply.status(409).send({ error: 'Email already registered', code: 'EMAIL_EXISTS' });
        const passwordHash = await bcryptjs_1.default.hash(data.password, 12);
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
    app.post('/login', async (req, reply) => {
        const data = LoginSchema.parse(req.body);
        const user = await prisma.user.findUnique({ where: { email: data.email } });
        if (!user)
            return reply.status(401).send({ error: 'Invalid credentials', code: 'INVALID_CREDENTIALS' });
        const valid = await bcryptjs_1.default.compare(data.password, user.passwordHash);
        if (!valid)
            return reply.status(401).send({ error: 'Invalid credentials', code: 'INVALID_CREDENTIALS' });
        const token = app.jwt.sign({ sub: user.id, email: user.email });
        return reply
            .status(200)
            .send({ token, user: { id: user.id, email: user.email, name: user.name } });
    });
    app.get('/me', {
        preHandler: async (req) => {
            await req.jwtVerify();
        },
    }, async (req, reply) => {
        const { sub } = req.user;
        const user = await prisma.user.findUnique({
            where: { id: sub },
            select: { id: true, email: true, name: true, createdAt: true },
        });
        if (!user)
            return reply.status(404).send({ error: 'Not found', code: 'NOT_FOUND' });
        return reply.status(200).send(user);
    });
}
