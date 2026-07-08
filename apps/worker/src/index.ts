import os from 'node:os';
import { PrismaClient } from '@prisma/client';
import pino from 'pino';
import dotenv from 'dotenv';
import { claimAndRun } from './executor';
import { heartbeatLoop } from './heartbeat';

dotenv.config({ path: '.env' });

const logger = pino({ name: 'worker' });

interface WorkerConfig {
  projectId: string;
  queueIds: string[];
  workerName: string;
  workerHost: string;
  workerVersion: string;
  pollIntervalMs: number;
  databaseUrl: string;
  authToken: string;
  backendUrl: string;
}

function parseEnv(): WorkerConfig {
  const projectId = process.env.PROJECT_ID;
  if (!projectId) {
    throw new Error('PROJECT_ID is required');
  }

  const queueIdsStr = process.env.QUEUE_IDS;
  if (!queueIdsStr) {
    throw new Error('QUEUE_IDS is required');
  }
  const queueIds = queueIdsStr
    .split(',')
    .map((q) => q.trim())
    .filter(Boolean);
  if (queueIds.length === 0) {
    throw new Error('QUEUE_IDS must contain at least one queue ID');
  }

  const workerName = process.env.WORKER_NAME || `worker-${os.hostname()}-${process.pid}`;
  const workerHost = process.env.WORKER_HOST || os.hostname();
  const workerVersion = process.env.WORKER_VERSION || '1.0.0';
  const pollIntervalMs = Math.max(100, Number.parseInt(process.env.POLL_INTERVAL_MS || '1000', 10));
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }
  const authToken = process.env.AUTH_TOKEN;
  if (!authToken) {
    throw new Error('AUTH_TOKEN is required');
  }
  const backendUrl = (process.env.BACKEND_URL || 'http://localhost:3000').replace(/\/$/, '');

  return {
    projectId,
    queueIds,
    workerName,
    workerHost,
    workerVersion,
    pollIntervalMs,
    databaseUrl,
    authToken,
    backendUrl,
  };
}

async function registerWorker(config: WorkerConfig): Promise<string> {
  const response = await fetch(`${config.backendUrl}/api/workers`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.authToken}`,
      'X-Project-Id': config.projectId,
    },
    body: JSON.stringify({
      name: config.workerName,
      host: config.workerHost,
      version: config.workerVersion,
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => 'Unknown error');
    throw new Error(`Worker registration failed (${response.status}): ${text}`);
  }

  const worker = (await response.json()) as { id: string };
  logger.info({ workerId: worker.id }, 'Worker registered successfully');
  return worker.id;
}

async function deregisterWorker(
  backendUrl: string,
  workerId: string,
  authToken: string,
  projectId: string
): Promise<void> {
  try {
    await fetch(`${backendUrl}/api/workers/${encodeURIComponent(workerId)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${authToken}`,
        'X-Project-Id': projectId,
      },
    });
  } catch (error) {
    logger.warn({ error }, 'Failed to deregister worker during shutdown');
  }
}

async function main(): Promise<void> {
  const config = parseEnv();
  logger.info({ config: { ...config, authToken: undefined } }, 'Starting worker');

  const prisma = new PrismaClient({
    datasourceUrl: config.databaseUrl,
  });

  let workerId: string;
  try {
    workerId = await registerWorker(config);
  } catch (error) {
    logger.error({ error }, 'Failed to register worker, exiting');
    await prisma.$disconnect();
    process.exit(1);
  }

  let activeJobs = 0;
  let running = true;

  const stopHeartbeat = heartbeatLoop(
    config.backendUrl,
    workerId,
    config.authToken,
    config.projectId,
    () => activeJobs
  );

  await prisma.$connect();

  const gracefulShutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, 'Received shutdown signal');
    running = false;
    stopHeartbeat();

    await deregisterWorker(config.backendUrl, workerId, config.authToken, config.projectId);
    logger.info('Worker marked as stopped');

    const deadline = Date.now() + 30_000;
    while (activeJobs > 0 && Date.now() < deadline) {
      logger.info(
        { activeJobs, remainingMs: deadline - Date.now() },
        'Waiting for active jobs to finish'
      );
      await new Promise((resolve) => setTimeout(resolve, 500));
    }

    if (activeJobs > 0) {
      logger.warn({ activeJobs }, 'Shutting down with active jobs still running');
    }

    logger.info('Shutting down');
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void gracefulShutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void gracefulShutdown('SIGTERM');
  });

  logger.info('Entering main polling loop');
  while (running) {
    try {
      await claimAndRun(
        prisma,
        config.projectId,
        config.queueIds,
        workerId,
        config.workerHost,
        (delta) => {
          activeJobs += delta;
          if (activeJobs < 0) activeJobs = 0;
        }
      );
    } catch (error) {
      logger.error({ error }, 'Error in polling loop');
    }
    if (!running) break;
    await new Promise((resolve) => setTimeout(resolve, config.pollIntervalMs));
  }
}

main().catch((error) => {
  logger.error({ error }, 'Fatal error in worker');
  process.exit(1);
});
