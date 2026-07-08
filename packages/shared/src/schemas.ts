import { z } from 'zod';

export const ApiKeySchema = z.object({
  projectId: z.string(),
  name: z.string().min(1).max(255),
  expiresAt: z.coerce.date().optional(),
});

export const CreateJobSchema = z.object({
  type: z.enum(['IMMEDIATE', 'DELAYED', 'SCHEDULED', 'CRON', 'BATCH']).default('IMMEDIATE'),
  queueName: z.string().min(1).max(255),
  payload: z.record(z.any()).default({}),
  priority: z.number().int().min(0).default(0),
  maxRetries: z.number().int().min(0).max(10).default(3),
  retryDelayMs: z.number().int().min(0).default(5000),
  retryStrategy: z.enum(['FIXED', 'LINEAR', 'EXPONENTIAL']).default('FIXED'),
  maxBackoffMs: z.number().int().min(0).default(60000),
  scheduledAt: z.coerce.date().optional(),
  runAfterAt: z.coerce.date().optional(),
  cronExpr: z.string().optional(),
  batchJobs: z
    .array(
      z.object({
        payload: z.record(z.any()).default({}),
        priority: z.number().int().min(0).optional(),
      })
    )
    .optional(),
});

export type CreateJobInput = z.infer<typeof CreateJobSchema>;
export type CreateApiKeyInput = z.infer<typeof ApiKeySchema>;

export const JOB_STATUSES = [
  'QUEUED',
  'SCHEDULED',
  'CLAIMED',
  'RUNNING',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
] as const;
export const RETRY_STRATEGIES = ['FIXED', 'LINEAR', 'EXPONENTIAL'] as const;
export const JOB_TYPES = ['IMMEDIATE', 'DELAYED', 'SCHEDULED', 'CRON', 'BATCH'] as const;
