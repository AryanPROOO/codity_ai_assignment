import 'fastify';
import { PrismaClient } from '@prisma/client';
import { requireAuth } from '../middleware/auth.js';

const prisma = new PrismaClient();

export default async function workerWsRoutes(app: any) {
  const clients: Set<any> = new Set();

  const broadcast = (message: Record<string, unknown>) => {
    const payload = JSON.stringify(message);
    for (const ws of clients) {
      if (ws.readyState === 1) {
        try {
          ws.send(payload);
        } catch {
          /* ignore */
        }
      }
    }
  };

  app.get(
    '/worker-ws',
    { preHandler: [requireAuth], websocket: true },
    (connection: any, req: any) => {
      const ws = connection.socket;
      clients.add(ws);

      ws.on('message', async (rawData: any) => {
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
        } catch {
          /* ignore malformed messages */
        }
      });

      ws.on('close', () => {
        clients.delete(ws);
      });

      return ws;
    }
  );
}
