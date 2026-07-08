# API Documentation

Base URL: `http://localhost:4000/api`

All requests require:
- `Authorization: Bearer <token>` — from `/auth/login` or `/auth/register`
- `x-project-id: <projectId>` — from `/projects` response

---

## Authentication

### POST `/auth/register`

Create a new user, organization, and default project.

```json
{
  "email": "user@example.com",
  "password": "securePass123",
  "name": "Jane Doe",
  "orgName": "Acme Corp"
}
```

Returns `201` with `{ token, user }`.

### POST `/auth/login`

```json
{
  "email": "admin@acme.com",
  "password": "admin123"
}
```

Returns `200` with `{ token, user }`.

### GET `/auth/me`

Returns the current user profile.

---

## Projects

### GET `/projects`

List projects the authenticated user belongs to.

Returns `200` with:
```json
[
  {
    "id": "proj-default-001",
    "name": "Default Project",
    "slug": "default",
    "orgId": "org-123",
    "orgName": "Acme Corp",
    "role": "ADMIN",
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
]
```

### POST `/projects`

```json
{
  "name": "New Project",
  "orgId": "org-123"
}
```

Returns `201` with project object.

### GET `/projects/:projectId`

Returns a single project by ID.

---

## Queues

### GET `/queues`

List queues for the user's project.

Returns `200` with:
```json
[
  {
    "id": "queue-123",
    "projectId": "proj-default-001",
    "name": "emails",
    "description": "Email sending queue",
    "priority": 1,
    "maxConcurrency": 5,
    "maxRetries": 3,
    "retryDelayMs": 5000,
    "retryStrategy": "LINEAR",
    "maxBackoffMs": 60000,
    "isPaused": false,
    "status": "active",
    "statsJson": "{}",
    "pendingJobs": 0,
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z"
  }
]
```

### POST `/queues`

Create a new queue.

```json
{
  "name": "notifications",
  "description": "Push notification queue",
  "priority": 2,
  "maxConcurrency": 10,
  "maxRetries": 2,
  "retryDelayMs": 3000,
  "retryStrategy": "FIXED",
  "maxBackoffMs": 60000
}
```

Returns `201` with queue object.

### PATCH `/queues/:queueId`

Update queue settings.

### DELETE `/queues/:queueId`

Permanently delete a queue.

### POST `/queues/:queueId/pause`

Pause a queue (new jobs will not be claimed).

Returns `200` with `{ message: "Queue paused" }`.

### POST `/queues/:queueId/resume`

Resume a paused queue.

---

## Jobs

### GET `/jobs`

List jobs for the user's project.

Query params:
| Param | Description |
|-------|-------------|
| `status` | Filter by status: `QUEUED`, `CLAIMED`, `RUNNING`, `COMPLETED`, `FAILED`, `CANCELLED` |
| `queueId` | Filter by queue ID |
| `type` | Filter by type: `IMMEDIATE`, `DELAYED`, `SCHEDULED`, `CRON`, `BATCH` |
| `limit` | Max results (default: 50) |
| `cursor` | Pagination cursor |

Returns `200` with job array.

### GET `/jobs/:jobId`

Returns a single job with executions, retry history, and creator.

### POST `/jobs`

Create and enqueue a new job.

```json
{
  "type": "IMMEDIATE",
  "queueName": "emails",
  "payload": { "to": "user@example.com", "subject": "Hello" },
  "priority": 0,
  "maxRetries": 3,
  "retryDelayMs": 5000,
  "retryStrategy": "FIXED",
  "maxBackoffMs": 60000
}
```

**Job types:**

- `IMMEDIATE`: enqueued right away
- `DELAYED`: add `runAfterAt` (ISO string, e.g. `"2024-01-01T01:00:00.000Z"`)
- `SCHEDULED`: add `scheduledAt` (ISO string)
- `CRON`: add `cronExpr` (e.g. `"*/5 * * * *"`)
- `BATCH`: add `batchJobs` array with per-job payloads

Returns `201` with job object.

### DELETE `/jobs/:jobId`

Delete a job. Only allowed when status is `QUEUED`, `CLAIMED`, or `SCHEDULED`.

### POST `/jobs/:jobId/retry`

Retry a failed or cancelled job.

```json
{
  "maxRetries": 5
}
```

### POST `/jobs/:jobId/cancel`

Cancel a queued or claimed job.

### GET `/jobs/:jobId/executions`

List execution records for a job.

### GET `/jobs/:jobId/logs`

List log entries for a job.

---

## Dead Letter Queue

### GET `/dlq`

List dead-lettered jobs for the user's project.

### POST `/dlq/:jobId/retry`

Retry a dead-lettered job (re-creates with fresh attempt count).

### DELETE `/dlq/:jobId`

Permanently remove a dead-lettered job.

---

## Workers

### GET `/workers`

List registered workers for the user's project.

### POST `/workers`

Register a new worker.

```json
{
  "name": "worker-1",
  "host": "host-1",
  "version": "1.0.0"
}
```

### DELETE `/workers/:workerId`

Deregister a worker.

---

## WebSocket

### WS `/api/ws`

Connect with `Authorization: Bearer <token>` and `x-project-id: <projectId>`.

Client can send heartbeat messages. Server pushes job status updates.

---

## Error Responses

All errors follow this shape:

```json
{
  "error": "Human-readable message",
  "code": "MACHINE_CODE",
  "statusCode": 400
}
```

Common codes:
| Code | Status | Description |
|------|--------|-------------|
| `UNAUTHORIZED` | 401 | Missing or invalid token |
| `FORBIDDEN` | 403 | No project membership |
| `BAD_REQUEST` | 400 | Missing required field or header |
| `NOT_FOUND` | 404 | Resource not found |
| `CONFLICT` | 409 | Invalid state transition |
| `EMAIL_EXISTS` | 409 | Registration email already taken |
