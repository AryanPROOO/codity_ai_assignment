"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.JOB_TYPES = exports.RETRY_STRATEGIES = exports.JOB_STATUSES = exports.CreateJobSchema = exports.ApiKeySchema = void 0;
const zod_1 = require("zod");
exports.ApiKeySchema = zod_1.z.object({
    projectId: zod_1.z.string(),
    name: zod_1.z.string().min(1).max(255),
    expiresAt: zod_1.z.coerce.date().optional(),
});
exports.CreateJobSchema = zod_1.z.object({
    type: zod_1.z.enum(['IMMEDIATE', 'DELAYED', 'SCHEDULED', 'CRON', 'BATCH']).default('IMMEDIATE'),
    queueName: zod_1.z.string().min(1).max(255),
    payload: zod_1.z.record(zod_1.z.any()).default({}),
    priority: zod_1.z.number().int().min(0).default(0),
    maxRetries: zod_1.z.number().int().min(0).max(10).default(3),
    retryDelayMs: zod_1.z.number().int().min(0).default(5000),
    retryStrategy: zod_1.z.enum(['FIXED', 'LINEAR', 'EXPONENTIAL']).default('FIXED'),
    maxBackoffMs: zod_1.z.number().int().min(0).default(60000),
    scheduledAt: zod_1.z.coerce.date().optional(),
    runAfterAt: zod_1.z.coerce.date().optional(),
    cronExpr: zod_1.z.string().optional(),
    batchJobs: zod_1.z
        .array(zod_1.z.object({
        payload: zod_1.z.record(zod_1.z.any()).default({}),
        priority: zod_1.z.number().int().min(0).optional(),
    }))
        .optional(),
});
exports.JOB_STATUSES = [
    'QUEUED',
    'SCHEDULED',
    'CLAIMED',
    'RUNNING',
    'COMPLETED',
    'FAILED',
    'CANCELLED',
];
exports.RETRY_STRATEGIES = ['FIXED', 'LINEAR', 'EXPONENTIAL'];
exports.JOB_TYPES = ['IMMEDIATE', 'DELAYED', 'SCHEDULED', 'CRON', 'BATCH'];
