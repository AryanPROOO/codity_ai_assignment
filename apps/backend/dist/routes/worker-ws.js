"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = workerWsRoutes;
require("fastify");
const client_1 = require("@prisma/client");
const auth_js_1 = require("../middleware/auth.js");
const prisma = new client_1.PrismaClient();
async function workerWsRoutes(app) {
    const clients = new Set();
    const broadcast = (message) => {
        const payload = JSON.stringify(message);
        for (const ws of clients) {
            if (ws.readyState === 1) {
                try {
                    ws.send(payload);
                }
                catch {
                    /* ignore */
                }
            }
        }
    };
    app.get('/worker-ws', { preHandler: [auth_js_1.requireAuth], websocket: true }, (connection, req) => {
        const ws = connection.socket;
        clients.add(ws);
        ws.on('message', async (rawData) => {
            try {
                const data = JSON.parse(rawData.toString());
                if (data.type === 'worker_heartbeat' && data.workerId) {
                    await prisma.worker.update({
                        where: { id: data.workerId },
                        data: {
                            status: data.status ?? 'idle',
                            activeJobs: data.activeJobs ?? 0,
                            lastSeen: new Date(),
                        },
                    });
                    await prisma.workerHeartbeat.create({
                        data: {
                            workerId: data.workerId,
                            status: data.status ?? 'idle',
                            activeJobs: data.activeJobs ?? 0,
                        },
                    });
                    broadcast({ type: 'worker_heartbeat', data });
                }
            }
            catch {
                /* ignore malformed messages */
            }
        });
        ws.on('close', () => {
            clients.delete(ws);
        });
        return ws;
    });
}
