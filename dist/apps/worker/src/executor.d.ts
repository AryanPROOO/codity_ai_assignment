import { PrismaClient, Job } from '@prisma/client';
export declare function claimJob(prisma: PrismaClient, projectId: string, queueId: string, workerId: string, workerHost: string): Promise<Job | null>;
export declare function markJobRunning(prisma: PrismaClient, projectId: string, jobId: string, workerId: string): Promise<void>;
export declare function completeJob(prisma: PrismaClient, projectId: string, jobId: string, status: 'completed' | 'failed', workerId: string, result: any, errorCode?: string, errorMessage?: string, errorStack?: string): Promise<void>;
export declare function claimAndRun(prisma: PrismaClient, projectId: string, queueIds: string[], workerId: string, workerHost: string, onActiveChange?: (delta: number) => void): Promise<void>;
//# sourceMappingURL=executor.d.ts.map