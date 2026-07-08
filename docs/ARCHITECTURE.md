# Architecture & Database Design

## Entities & ER Diagram

The system follows a normalized relational schema designed for consistency, auditability, and query performance. The core entities are:

```
┌────────────────────────────────────────────┐
│              User                          │
│  id PK, email, passwordHash, name         │
│  createdAt, updatedAt                      │
└──────────────┬─────────────────────────────┘
               │ 1..*
     ┌─────────▼──────────┐
     │    Membership      │  (User ↔ Org ↔ Project)
     │  userId, orgId,    │
     │  projectId, role   │
     └────────────────────┘
               │
       ┌───────┴──────────┐
       ▼                  ▼
┌──────────────┐   ┌──────────────┐
│ Organization │   │  Project     │
│ id, name     │   │ id, name,    │
│  slug (UQ)   │   │ slug, orgId  │
└──────────────┘   └──────┬───────┘
                          │ 1..*
          ┌───────────────┼────────────────┐
          ▼               ▼                ▼
    ┌──────────┐   ┌─────────┐   ┌─────────────┐
    │  Queue    │   │  Job    │   │ ApiKey      │
    │ id, name  │◄──┤ queueId │   │ prefix(UQ)  │
    │ retry cfg │   │ status  │   │ projectId   │
    │ max conc. │   │ payload │   └─────────────┘
    └──────────┘   │ runsAfter│
                    │ retries  │
    1..* ─────────►└──────────┘
    JobExecution (attempt, workerId, timings)
    RetryHistory (attemptNumber, delayMs)
    JobLog (level, message, meta)

┌──────────────┐     1      ┌──────────────┐
│  ScheduledJob │──────────►│  Job          │
│  Definition   │ jobId (UQ)│              │
│  cronExpr     │           └──────────────┘
│  nextRunAt    │
└──────────────┘

┌──────────────┐     1      ┌──────────────┐
│  DeadLetter   │──────────►│  Job (failed)│
│  QueueEntry   │ jobId(UQ) │              │
│  reason       │           └──────────────┘
└──────────────┘

┌──────────────┐     1      ┌──────────────┐
│  Worker       │──────────►│  WorkerHb    │
│  status       │           │  receivedAt  │
│  lastSeen     │           └──────────────┘
└──────────────┘

┌─────────────────────────────────────────────┐
│  Lock (distributed)                         │
│  key (UQ), owner, expiresAt                 │
└─────────────────────────────────────────────┘
```

## Normalization

- **3NF**: All non-key attributes depend solely on the primary key.
- **Jr. 3NF**: No transitive dependencies (e.g., `WorkerHeartbeat.receivedAt` is independent).
- **JSON payloads** for jobs (flexible, schema-less execution data) without denormalizing columns.

## Indexing Strategy

| Index | Reason |
|---|---|
| `jobs(projectId, status, runAfterAt)` | Fast queue lookups + scheduler tick |
| `jobs(queueId, status, priority, createdAt)` | Worker claim query (ORDER BY + FILTER) |
| `jobs(status, runAfterAt)` | Scheduler recovery (stale QUEUED/SCHEDULED) |
| `workerHeartbeats(workerId, receivedAt)` | Latest heartbeat per worker |
| `workerHeartbeats(receivedAt)` | TTL cleanup on heartbeat aging |
| `queues(projectId, status)` | Queue list + health counts |
| `locks(expiresAt)` | Scheduled lock expiry cleanup |
| `jobLogs(jobId, createdAt)` | Log scroll for job detail page |

## Cascading Behavior

- `Project → Queue/Job/ApiKey/DLQ/etc`: `ON DELETE CASCADE`. Deleting a project deletes all related data.
- `Queue → Job`: `ON DELETE CASCADE`. Deleting a queue removes all jobs.
- `Job → JobExecution/RetryHistory/DLQ/Logs/WorkflowSteps`: `ON DELETE CASCADE`.

## Performance Considerations

- **Bulk reads**: Queue health counts use `_count` to avoid N+1.
- **Pagination**: Cursor pagination on `jobs` by `id` + `createdAt` prevents deep offset scans.
- **Lock-free queue**: `FOR UPDATE SKIP LOCKED` allows parallel workers without coarse DB locks.
- **Archival**: Old worker heartbeats/logs can be partitioned or TTL-deleted via `locks(expiresAt)` index scans.
