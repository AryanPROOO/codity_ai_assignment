"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = apiKeyRoutes;
const client_1 = require("@prisma/client");
const node_crypto_1 = __importDefault(require("node:crypto"));
const auth_js_1 = require("../middleware/auth.js");
const shared_1 = require("@scheduler/shared");
const prisma = new client_1.PrismaClient();
async function apiKeyRoutes(app) {
    app.get('/api-keys', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const projectId = (0, auth_js_1.getProjectId)(req, reply);
        const keys = await prisma.projectApiKey.findMany({
            where: { projectId },
            select: {
                id: true,
                prefix: true,
                name: true,
                lastUsedAt: true,
                expiresAt: true,
                createdAt: true,
            },
        });
        return keys;
    });
    app.post('/api-keys', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const projectId = (0, auth_js_1.getProjectId)(req, reply);
        const data = shared_1.ApiKeySchema.parse(req.body);
        const fullKey = 'sk_' + node_crypto_1.default.randomBytes(24).toString('hex');
        const keyHash = node_crypto_1.default.createHash('sha256').update(fullKey).digest('hex');
        const prefix = fullKey.slice(0, 12);
        const record = await prisma.projectApiKey.create({
            data: {
                keyHash,
                prefix,
                name: data.name,
                projectId,
                expiresAt: data.expiresAt || null,
            },
            select: { id: true, prefix: true, name: true, expiresAt: true, createdAt: true },
        });
        return reply.status(201).send({ ...record, key: fullKey });
    });
    app.delete('/api-keys/:keyId', { preHandler: [auth_js_1.requireAuth] }, async (req, reply) => {
        const projectId = (0, auth_js_1.getProjectId)(req, reply);
        const keyId = req.params.keyId;
        await prisma.projectApiKey.deleteMany({ where: { id: keyId, projectId } });
        return reply.status(204).send();
    });
}
