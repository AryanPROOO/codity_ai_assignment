"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const bcrypt_1 = __importDefault(require("bcrypt"));
const prisma = new client_1.PrismaClient();
async function main() {
    await prisma.$executeRaw `CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`;
    await prisma.$executeRaw `CREATE EXTENSION IF NOT EXISTS "btree_gist"`;
    const org = await prisma.organization.upsert({
        where: { slug: 'acme' },
        update: {},
        create: { name: 'Acme Corp', slug: 'acme' },
    });
    const adminPassword = await bcrypt_1.default.hash('admin123', 10);
    await prisma.user.upsert({
        where: { email: 'admin@acme.com' },
        update: {},
        create: {
            email: 'admin@acme.com',
            passwordHash: adminPassword,
            name: 'Admin User',
        },
    });
    const member = await prisma.user.upsert({
        where: { email: 'member@acme.com' },
        update: {},
        create: {
            email: 'member@acme.com',
            passwordHash: await bcrypt_1.default.hash('member123', 10),
            name: 'Member User',
        },
    });
    const firstUser = await prisma.user.findFirst();
    if (!firstUser)
        throw new Error('No user found');
    const existing = await prisma.membership.findFirst({
        where: { userId: firstUser.id, orgId: org.id, projectId: null },
    });
    if (existing) {
        await prisma.membership.update({ where: { id: existing.id }, data: { role: 'ADMIN' } });
    }
    else {
        await prisma.membership.create({ data: { userId: firstUser.id, orgId: org.id, role: 'ADMIN' } });
    }
    const project = await prisma.project.upsert({
        where: { id: 'proj-default-001' },
        update: {},
        create: {
            id: 'proj-default-001',
            name: 'Default Project',
            slug: 'default',
            orgId: org.id,
        },
    });
    await prisma.membership.upsert({
        where: { userId_orgId_projectId: { userId: member.id, orgId: org.id, projectId: project.id } },
        update: { role: 'MEMBER' },
        create: { userId: member.id, orgId: org.id, projectId: project.id, role: 'MEMBER' },
    });
    await prisma.membership.upsert({
        where: { userId_orgId_projectId: { userId: firstUser.id, orgId: org.id, projectId: project.id } },
        update: { role: 'ADMIN' },
        create: { userId: firstUser.id, orgId: org.id, projectId: project.id, role: 'ADMIN' },
    });
    await prisma.queue.createMany({
        data: [
            {
                projectId: project.id,
                name: 'emails',
                description: 'Email sending queue',
                priority: 1,
                maxConcurrency: 5,
                maxRetries: 3,
                retryDelayMs: 5000,
                retryStrategy: 'LINEAR',
            },
            {
                projectId: project.id,
                name: 'notifications',
                description: 'Push notification queue',
                priority: 2,
                maxConcurrency: 10,
                maxRetries: 2,
                retryDelayMs: 3000,
                retryStrategy: 'FIXED',
            },
            {
                projectId: project.id,
                name: 'image-processing',
                description: 'Image processing jobs',
                priority: 5,
                maxConcurrency: 2,
                maxRetries: 5,
                retryDelayMs: 10000,
                retryStrategy: 'EXPONENTIAL',
                maxBackoffMs: 120000,
            },
        ],
        skipDuplicates: true,
    });
    console.log('Seed data created successfully');
}
main()
    .catch((e) => { console.error(e); process.exit(1); })
    .finally(async () => { await prisma.$disconnect(); });
