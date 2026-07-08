"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config({ path: '.env' });
const fastify_1 = __importDefault(require("fastify"));
const jwt_1 = __importDefault(require("@fastify/jwt"));
const jobs_1 = __importDefault(require("../jobs"));
async function buildApp() {
    const app = (await (0, fastify_1.default)({ logger: false }));
    await app.register(jwt_1.default, { secret: 'test-secret' });
    await app.register(jobs_1.default, { prefix: '/api' });
    app.addHook('onRequest', async (req) => {
        req.user = { sub: 'user-1', email: 'test@x.com' };
        req.projectId = 'proj-1';
        req.jwtVerify = async () => ({ sub: 'user-1', email: 'test@x.com' });
    });
    return app;
}
(0, vitest_1.describe)('Jobs routes', () => {
    let app;
    (0, vitest_1.beforeAll)(async () => {
        app = await buildApp();
        await app.ready();
    });
    (0, vitest_1.afterAll)(async () => {
        await app.close();
    });
    (0, vitest_1.it)('returns jobs list', async () => {
        const res = await app.inject({ method: 'GET', url: '/api/jobs' });
        (0, vitest_1.expect)(res.statusCode).toBe(200);
        (0, vitest_1.expect)(Array.isArray(JSON.parse(res.body))).toBe(true);
    });
    (0, vitest_1.it)('returns 400 without queueName', async () => {
        const res = await app.inject({
            method: 'POST',
            url: '/api/jobs',
            payload: { type: 'IMMEDIATE' },
        });
        (0, vitest_1.expect)(res.statusCode).toBe(400);
    });
});
