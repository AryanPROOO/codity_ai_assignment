import { PrismaClient, RetryStrategy, Job } from '@prisma/client';
import pino from 'pino';

const logger = pino({ name: 'executor' });

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function calcNextRetryDelay(
  attempt: number,
  strategy: RetryStrategy,
  baseDelay: number,
  maxBackoff: number
): number {
  if (strategy === 'FIXED') return baseDelay;
  let delay = baseDelay;
  if (strategy === 'LINEAR') delay = baseDelay * attempt;
  if (strategy === 'EXPONENTIAL') delay = baseDelay * Math.pow(2, attempt - 1);
  return Math.min(delay, maxBackoff);
}

export async function claimJob(
  prisma: PrismaClient,
  projectId: string,
  queueId: string,
  workerId: string,
  workerHost: string
): Promise<Job | null> {
  const result = await prisma.$queryRaw<[Job]>`
    WITH next_job AS (
      SELECT "id"
      FROM "jobs"
      WHERE "projectId" = ${projectId}
        AND "queueId" = ${queueId}
        AND "status" = 'QUEUED'
        AND ("runAfterAt" IS NULL OR "runAfterAt" <= NOW())
      ORDER BY "priority" DESC, "createdAt" ASC
      LIMIT 1
      FOR UPDATE SKIP LOCKED
    )
    UPDATE "jobs"
    SET "status" = 'CLAIMED',
        "claimedAt" = NOW(),
        "updatedAt" = NOW()
    WHERE "id" = (SELECT "id" FROM next_job)
    RETURNING *
  `;

  const job = result[0] as Job | undefined;
  if (!job) return null;

  await prisma.jobExecution.create({
    data: {
      jobId: job.id,
      attempt: (job.retriesUsed || 0) + 1,
      workerId,
      workerHost,
      status: 'claimed',
      input: job.payload as any,
    },
  });

  return job;
}

export async function markJobRunning(
  prisma: PrismaClient,
  projectId: string,
  jobId: string,
  workerId: string
): Promise<void> {
  await prisma.job.updateMany({
    where: { id: jobId, status: 'CLAIMED', projectId },
    data: {
      status: 'RUNNING',
      startedAt: new Date(),
      updatedAt: new Date(),
    },
  });

  await prisma.jobExecution.updateMany({
    where: { jobId, workerId, status: 'claimed' },
    data: { status: 'running', startedAt: new Date() },
  });
}

export async function completeJob(
  prisma: PrismaClient,
  projectId: string,
  jobId: string,
  status: 'completed' | 'failed',
  workerId: string,
  result: any,
  errorCode?: string,
  errorMessage?: string,
  errorStack?: string
): Promise<void> {
  await prisma.$transaction(
    async (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => {
      const job = await tx.job.findUnique({ where: { id: jobId } });
      if (!job || job.projectId !== projectId) return;

      if (status === 'completed') {
        await tx.job.update({
          where: { id: jobId },
          data: { status: 'COMPLETED', result: result ?? {}, finishedAt: new Date() },
        });
        const startedAt = job.startedAt?.getTime() || Date.now();
        await tx.jobExecution.updateMany({
          where: { jobId, workerId, status: { not: 'completed' } },
          data: {
            status: 'completed',
            result: result ?? {},
            finishedAt: new Date(),
            durationMs: Date.now() - startedAt,
          },
        });
      } else {
        const shouldRetry = (job.retriesUsed || 0) < job.maxRetries;
        const nextRetryDelay = calcNextRetryDelay(
          (job.retriesUsed || 0) + 1,
          job.retryStrategy,
          job.retryDelayMs,
          job.maxBackoffMs
        );

        if (shouldRetry) {
          await tx.job.update({
            where: { id: jobId },
            data: {
              status: 'QUEUED',
              retriesUsed: { increment: 1 },
              runAfterAt: new Date(Date.now() + nextRetryDelay),
              errorCode: errorCode || null,
              errorMessage: errorMessage || null,
              errorStack: errorStack || null,
            },
          });
          await tx.retryHistory.create({
            data: {
              jobId,
              attemptNumber: (job.retriesUsed || 0) + 1,
              previousStatus: job.status,
              newStatus: 'QUEUED',
              errorCode: errorCode || null,
              errorMessage: errorMessage || null,
              retryDelayMs: nextRetryDelay,
            },
          });
        } else {
          await tx.job.update({
            where: { id: jobId },
            data: {
              status: 'FAILED',
              errorCode,
              errorMessage,
              errorStack,
              result: result ?? null,
              finishedAt: new Date(),
            },
          });
          await tx.deadLetterQueueEntry.create({
            data: {
              jobId,
              originalJobId: jobId,
              queueId: job.queueId,
              projectId,
              reason: errorMessage || 'Max retries exceeded',
              payload: job.payload as any,
              result: result ?? null,
              errorCode,
              errorMessage: errorMessage || null,
              errorStack: errorStack || null,
              retriesUsed: job.retriesUsed + 1,
            },
          });
        }

        await tx.jobExecution.updateMany({
          where: { jobId, workerId, status: { not: 'completed' } },
          data: { status, errorCode, errorMessage, errorStack, finishedAt: new Date() },
        });
      }
    }
  );
}

export async function claimAndRun(
  prisma: PrismaClient,
  projectId: string,
  queueIds: string[],
  workerId: string,
  workerHost: string,
  onActiveChange?: (delta: number) => void
): Promise<void> {
  const claimedJobs: { job: Job; queueId: string }[] = [];

  for (const queueId of queueIds) {
    const job = await claimJob(prisma, projectId, queueId, workerId, workerHost);
    if (job) {
      claimedJobs.push({ job, queueId });
    }
  }

  if (claimedJobs.length === 0) return;

  const executions = claimedJobs.map(async ({ job, queueId }) => {
    try {
      onActiveChange?.(1);
      await markJobRunning(prisma, projectId, job.id, workerId);

      const payload = job.payload as Record<string, any>;
      const complexity = (payload?.complexity || 'medium') as 'low' | 'medium' | 'high';
      const sleepMs = complexity === 'high' ? 2000 : complexity === 'low' ? 500 : 1000;

      logger.info({ jobId: job.id, queueId, complexity }, 'Executing job');
      await sleep(sleepMs);

      await completeJob(prisma, projectId, job.id, 'completed', workerId, {
        executedAt: new Date().toISOString(),
      });
      logger.info({ jobId: job.id }, 'Job completed');
    } catch (error) {
      logger.error({ jobId: job.id, queueId, error }, 'Job execution failed');
      try {
        await completeJob(
          prisma,
          projectId,
          job.id,
          'failed',
          workerId,
          null,
          'EXECUTION_ERROR',
          error instanceof Error ? error.message : 'Unknown error',
          error instanceof Error ? error.stack : undefined
        );
      } catch (completeError) {
        logger.error({ jobId: job.id, error: completeError }, 'Failed to mark job as failed');
      }
    } finally {
      onActiveChange?.(-1);
    }
  });

  await Promise.all(executions);
}
