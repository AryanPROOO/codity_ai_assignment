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
const auth_1 = __importDefault(require("../auth"));
async function buildApp() {
    const app = (await (0, fastify_1.default)({ logger: false }));
    await app.register(jwt_1.default, { secret: 'test-secret' });
    await app.register(auth_1.default);
    return app;
}
(0, vitest_1.describe)('Auth routes', () => {
    let app;
    (0, vitest_1.beforeAll)(async () => {
        app = await buildApp();
        await app.ready();
    });
    (0, vitest_1.afterAll)(async () => {
        await app.close();
    });
    (0, vitest_1.it)('rejects invalid login credentials', async () => {
        const res = await app.inject({
            method: 'POST',
            url: '/login',
            payload: { email: 'nope@x.com', password: 'wrong' },
        });
        (0, vitest_1.expect)(res.statusCode).toBe(401);
    });
    (0, vitest_1.it)('registers a user with unique org', async () => {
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
        (0, vitest_1.expect)(res.statusCode).toBe(201);
        const body = JSON.parse(res.body);
        (0, vitest_1.expect)(body).toHaveProperty('token');
        (0, vitest_1.expect)(body.user.email).toContain('@x.com');
    });
});
