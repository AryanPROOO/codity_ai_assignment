"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildApp = buildApp;
const client_1 = require("@prisma/client");
const jwt_1 = __importDefault(require("@fastify/jwt"));
const cors_1 = __importDefault(require("@fastify/cors"));
const rate_limit_1 = __importDefault(require("@fastify/rate-limit"));
const dotenv_1 = __importDefault(require("dotenv"));
const zod_1 = require("zod");
const scheduler_1 = require("./scheduler");
const auth_js_1 = __importDefault(require("./routes/auth.js"));
const api_keys_js_1 = __importDefault(require("./routes/api-keys.js"));
const projects_js_1 = __importDefault(require("./routes/projects.js"));
const queues_js_1 = __importDefault(require("./routes/queues.js"));
const jobs_js_1 = __importDefault(require("./routes/jobs.js"));
const workers_js_1 = __importDefault(require("./routes/workers.js"));
const worker_ws_js_1 = __importDefault(require("./routes/worker-ws.js"));
const dlq_js_1 = __importDefault(require("./routes/dlq.js"));
dotenv_1.default.config({ path: '.env' });
const PORT = Number(process.env.PORT) || 4000;
async function buildApp() {
    const app = (await Promise.resolve().then(() => __importStar(require('fastify')))).default({
        logger: { level: 'info', transport: { target: 'pino-pretty' } },
    });
    const prisma = new client_1.PrismaClient();
    await app.register(cors_1.default, { origin: true });
    await app.register(rate_limit_1.default, { global: true, max: 200, timeWindow: '1 minute' });
    await app.register(jwt_1.default, {
        secret: process.env.JWT_SECRET || 'dev-secret-change-me',
        sign: { expiresIn: '7d' },
    });
    app.decorate('prisma', prisma);
    app.addHook('onReady', async () => {
        app.log.info('Server ready');
    });
    app.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }));
    app.register(auth_js_1.default, { prefix: '/api/auth' });
    app.register(api_keys_js_1.default, { prefix: '/api' });
    app.register(projects_js_1.default, { prefix: '/api/projects' });
    app.register(queues_js_1.default, { prefix: '/api' });
    app.register(jobs_js_1.default, { prefix: '/api' });
    app.register(workers_js_1.default, { prefix: '/api' });
    app.register(worker_ws_js_1.default, { prefix: '/api' });
    app.register(dlq_js_1.default, { prefix: '/api' });
    app.setErrorHandler((err, req, reply) => {
        req.log.error(err);
        if (err instanceof zod_1.ZodError) {
            return reply.status(400).send({
                error: 'Validation failed',
                code: 'VALIDATION_ERROR',
                statusCode: 400,
                details: err.errors,
            });
        }
        const status = err.statusCode || 500;
        reply.status(status).send({
            error: err.message || 'Internal server error',
            code: err.code,
            statusCode: status,
        });
    });
    await (0, scheduler_1.startSchedulerTick)(app);
    return app;
}
buildApp()
    .then((app) => app.listen({ port: PORT }))
    .catch((err) => {
    console.error(err);
    process.exit(1);
});
