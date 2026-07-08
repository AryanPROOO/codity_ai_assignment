CREATE TYPE "Role" AS ENUM ('OWNER', 'ADMIN', 'MEMBER', 'VIEWER');
CREATE TYPE "JobStatus" AS ENUM ('QUEUED', 'SCHEDULED', 'CLAIMED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED');
CREATE TYPE "JobType" AS ENUM ('IMMEDIATE', 'DELAYED', 'SCHEDULED', 'CRON', 'BATCH');
CREATE TYPE "RetryStrategy" AS ENUM ('FIXED', 'LINEAR', 'EXPONENTIAL');

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "organizations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "projects" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "orgId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "memberships" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "orgId" TEXT NOT NULL,
    "projectId" TEXT,
    "role" "Role" NOT NULL DEFAULT 'MEMBER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "memberships_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "projectApiKeys" (
    "id" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "lastUsedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "projectApiKeys_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "queues" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "maxConcurrency" INTEGER NOT NULL DEFAULT 10,
    "maxRetries" INTEGER NOT NULL DEFAULT 3,
    "retryDelayMs" INTEGER NOT NULL DEFAULT 5000,
    "retryStrategy" "RetryStrategy" NOT NULL DEFAULT 'FIXED',
    "maxBackoffMs" INTEGER NOT NULL DEFAULT 60000,
    "isPaused" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'active',
    "statsJson" TEXT DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "queues_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "jobs" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "queueId" TEXT NOT NULL,
    "type" "JobType" NOT NULL,
    "status" "JobStatus" NOT NULL DEFAULT 'QUEUED',
    "priority" INTEGER NOT NULL DEFAULT 0,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "result" JSONB,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "errorStack" TEXT,
    "scheduledAt" TIMESTAMP(3),
    "runAfterAt" TIMESTAMP(3),
    "maxRetries" INTEGER NOT NULL DEFAULT 3,
    "retriesUsed" INTEGER NOT NULL DEFAULT 0,
    "retryDelayMs" INTEGER NOT NULL DEFAULT 5000,
    "retryStrategy" "RetryStrategy" NOT NULL DEFAULT 'FIXED',
    "maxBackoffMs" INTEGER NOT NULL DEFAULT 60000,
    "triggeredByJobId" TEXT,
    "claimedAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    CONSTRAINT "jobs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "jobExecutions" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "attempt" INTEGER NOT NULL,
    "workerId" TEXT,
    "workerHost" TEXT,
    "status" TEXT NOT NULL,
    "input" JSONB NOT NULL DEFAULT '{}',
    "result" JSONB,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "errorStack" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "durationMs" INTEGER,
    CONSTRAINT "jobExecutions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "retryHistories" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "attemptNumber" INTEGER NOT NULL,
    "previousStatus" TEXT NOT NULL,
    "newStatus" TEXT NOT NULL,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "retryDelayMs" INTEGER,
    "retriedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "retryHistories_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "workers" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "host" TEXT,
    "version" TEXT,
    "status" TEXT NOT NULL DEFAULT 'idle',
    "activeJobs" INTEGER NOT NULL DEFAULT 0,
    "lastSeen" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "stoppedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "workers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "workerHeartbeats" (
    "id" TEXT NOT NULL,
    "workerId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "activeJobs" INTEGER NOT NULL DEFAULT 0,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "workerHeartbeats_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "deadLetterQueueEntries" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "originalJobId" TEXT NOT NULL,
    "queueId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "result" JSONB,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "errorStack" TEXT,
    "retriesUsed" INTEGER NOT NULL,
    "failedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "deadLetterQueueEntries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "scheduledJobDefinitions" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "cronExpr" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "nextRunAt" TIMESTAMP(3) NOT NULL,
    "lastRunAt" TIMESTAMP(3),
    "runCount" INTEGER NOT NULL DEFAULT 0,
    "isPaused" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "scheduledJobDefinitions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "jobWorkflowSteps" (
    "id" TEXT NOT NULL,
    "parentJobId" TEXT NOT NULL,
    "childJobId" TEXT NOT NULL,
    "stepIndex" INTEGER NOT NULL,
    "condition" TEXT DEFAULT 'on_success',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "jobWorkflowSteps_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "jobLogs" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "level" TEXT NOT NULL DEFAULT 'info',
    "message" TEXT NOT NULL,
    "meta" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "jobLogs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "locks" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "owner" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "locks_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "organizations_slug_key" ON "organizations"("slug");
CREATE UNIQUE INDEX "projects_orgId_slug_key" ON "projects"("orgId","slug");
CREATE UNIQUE INDEX "memberships_userId_orgId_projectId_key" ON "memberships"("userId","orgId","projectId");
CREATE INDEX "memberships_orgId_idx" ON "memberships"("orgId");
CREATE INDEX "memberships_userId_idx" ON "memberships"("userId");
CREATE UNIQUE INDEX "projectApiKeys_keyHash_key" ON "projectApiKeys"("keyHash");
CREATE UNIQUE INDEX "projectApiKeys_prefix_key" ON "projectApiKeys"("prefix");
CREATE INDEX "projectApiKeys_projectId_idx" ON "projectApiKeys"("projectId");
CREATE UNIQUE INDEX "queues_projectId_name_key" ON "queues"("projectId","name");
CREATE INDEX "queues_projectId_status_idx" ON "queues"("projectId","status");
CREATE INDEX "queues_isPaused_idx" ON "queues"("isPaused");
CREATE INDEX "jobs_projectId_status_runAfterAt_idx" ON "jobs"("projectId","status","runAfterAt");
CREATE INDEX "jobs_queueId_status_priority_createdAt_idx" ON "jobs"("queueId","status","priority","createdAt");
CREATE INDEX "jobs_status_runAfterAt_idx" ON "jobs"("status","runAfterAt");
CREATE INDEX "jobs_projectId_createdAt_idx" ON "jobs"("projectId","createdAt");
CREATE INDEX "jobExecutions_jobId_attempt_idx" ON "jobExecutions"("jobId","attempt");
CREATE INDEX "jobExecutions_workerId_idx" ON "jobExecutions"("workerId");
CREATE INDEX "jobExecutions_startedAt_idx" ON "jobExecutions"("startedAt");
CREATE INDEX "retryHistories_jobId_idx" ON "retryHistories"("jobId");
CREATE INDEX "retryHistories_retriedAt_idx" ON "retryHistories"("retriedAt");
CREATE INDEX "workers_projectId_status_idx" ON "workers"("projectId","status");
CREATE INDEX "workers_lastSeen_idx" ON "workers"("lastSeen");
CREATE INDEX "workerHeartbeats_workerId_receivedAt_idx" ON "workerHeartbeats"("workerId","receivedAt");
CREATE INDEX "workerHeartbeats_receivedAt_idx" ON "workerHeartbeats"("receivedAt");
CREATE UNIQUE INDEX "deadLetterQueueEntries_jobId_key" ON "deadLetterQueueEntries"("jobId");
CREATE INDEX "deadLetterQueueEntries_projectId_failedAt_idx" ON "deadLetterQueueEntries"("projectId","failedAt");
CREATE INDEX "deadLetterQueueEntries_queueId_idx" ON "deadLetterQueueEntries"("queueId");
CREATE UNIQUE INDEX "scheduledJobDefinitions_jobId_key" ON "scheduledJobDefinitions"("jobId");
CREATE INDEX "jobWorkflowSteps_parentJobId_idx" ON "jobWorkflowSteps"("parentJobId");
CREATE INDEX "jobWorkflowSteps_childJobId_idx" ON "jobWorkflowSteps"("childJobId");
CREATE INDEX "jobLogs_jobId_createdAt_idx" ON "jobLogs"("jobId","createdAt");
CREATE INDEX "jobLogs_createdAt_idx" ON "jobLogs"("createdAt");
CREATE UNIQUE INDEX "locks_key_key" ON "locks"("key");
CREATE INDEX "locks_expiresAt_idx" ON "locks"("expiresAt");

ALTER TABLE "projects" ADD CONSTRAINT "projects_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "organizations"("id") ON DELETE CASCADE;
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE;
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "organizations"("id") ON DELETE CASCADE;
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE;
ALTER TABLE "projectApiKeys" ADD CONSTRAINT "projectApiKeys_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE;
ALTER TABLE "queues" ADD CONSTRAINT "queues_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE;
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE;
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_queueId_fkey" FOREIGN KEY ("queueId") REFERENCES "queues"("id") ON DELETE CASCADE;
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_triggeredByJobId_fkey" FOREIGN KEY ("triggeredByJobId") REFERENCES "jobs"("id");
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id");
ALTER TABLE "jobExecutions" ADD CONSTRAINT "jobExecutions_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE;
ALTER TABLE "retryHistories" ADD CONSTRAINT "retryHistories_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE;
ALTER TABLE "workers" ADD CONSTRAINT "workers_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id");
ALTER TABLE "workerHeartbeats" ADD CONSTRAINT "workerHeartbeats_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "workers"("id") ON DELETE CASCADE;
ALTER TABLE "deadLetterQueueEntries" ADD CONSTRAINT "deadLetterQueueEntries_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE;
ALTER TABLE "scheduledJobDefinitions" ADD CONSTRAINT "scheduledJobDefinitions_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE;
ALTER TABLE "jobWorkflowSteps" ADD CONSTRAINT "jobWorkflowSteps_parentJobId_fkey" FOREIGN KEY ("parentJobId") REFERENCES "jobs"("id") ON DELETE CASCADE;
ALTER TABLE "jobWorkflowSteps" ADD CONSTRAINT "jobWorkflowSteps_childJobId_fkey" FOREIGN KEY ("childJobId") REFERENCES "jobs"("id") ON DELETE CASCADE;
ALTER TABLE "jobLogs" ADD CONSTRAINT "jobLogs_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE;
