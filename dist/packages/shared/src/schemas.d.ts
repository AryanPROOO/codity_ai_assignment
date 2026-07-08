import { z } from 'zod';
export declare const ApiKeySchema: z.ZodObject<{
    projectId: z.ZodString;
    name: z.ZodString;
    expiresAt: z.ZodOptional<z.ZodDate>;
}, "strip", z.ZodTypeAny, {
    name: string;
    projectId: string;
    expiresAt?: Date | undefined;
}, {
    name: string;
    projectId: string;
    expiresAt?: Date | undefined;
}>;
export declare const CreateJobSchema: z.ZodObject<{
    type: z.ZodDefault<z.ZodEnum<["IMMEDIATE", "DELAYED", "SCHEDULED", "CRON", "BATCH"]>>;
    queueName: z.ZodString;
    payload: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodAny>>;
    priority: z.ZodDefault<z.ZodNumber>;
    maxRetries: z.ZodDefault<z.ZodNumber>;
    retryDelayMs: z.ZodDefault<z.ZodNumber>;
    retryStrategy: z.ZodDefault<z.ZodEnum<["FIXED", "LINEAR", "EXPONENTIAL"]>>;
    maxBackoffMs: z.ZodDefault<z.ZodNumber>;
    scheduledAt: z.ZodOptional<z.ZodDate>;
    runAfterAt: z.ZodOptional<z.ZodDate>;
    cronExpr: z.ZodOptional<z.ZodString>;
    batchJobs: z.ZodOptional<z.ZodArray<z.ZodObject<{
        payload: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodAny>>;
        priority: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        payload: Record<string, any>;
        priority?: number | undefined;
    }, {
        priority?: number | undefined;
        payload?: Record<string, any> | undefined;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
    type: "IMMEDIATE" | "DELAYED" | "SCHEDULED" | "CRON" | "BATCH";
    priority: number;
    payload: Record<string, any>;
    maxRetries: number;
    retryDelayMs: number;
    retryStrategy: "FIXED" | "LINEAR" | "EXPONENTIAL";
    maxBackoffMs: number;
    queueName: string;
    cronExpr?: string | undefined;
    scheduledAt?: Date | undefined;
    runAfterAt?: Date | undefined;
    batchJobs?: {
        payload: Record<string, any>;
        priority?: number | undefined;
    }[] | undefined;
}, {
    queueName: string;
    type?: "IMMEDIATE" | "DELAYED" | "SCHEDULED" | "CRON" | "BATCH" | undefined;
    cronExpr?: string | undefined;
    priority?: number | undefined;
    payload?: Record<string, any> | undefined;
    scheduledAt?: Date | undefined;
    runAfterAt?: Date | undefined;
    maxRetries?: number | undefined;
    retryDelayMs?: number | undefined;
    retryStrategy?: "FIXED" | "LINEAR" | "EXPONENTIAL" | undefined;
    maxBackoffMs?: number | undefined;
    batchJobs?: {
        priority?: number | undefined;
        payload?: Record<string, any> | undefined;
    }[] | undefined;
}>;
export type CreateJobInput = z.infer<typeof CreateJobSchema>;
export type CreateApiKeyInput = z.infer<typeof ApiKeySchema>;
export declare const JOB_STATUSES: readonly ["QUEUED", "SCHEDULED", "CLAIMED", "RUNNING", "COMPLETED", "FAILED", "CANCELLED"];
export declare const RETRY_STRATEGIES: readonly ["FIXED", "LINEAR", "EXPONENTIAL"];
export declare const JOB_TYPES: readonly ["IMMEDIATE", "DELAYED", "SCHEDULED", "CRON", "BATCH"];
//# sourceMappingURL=schemas.d.ts.map