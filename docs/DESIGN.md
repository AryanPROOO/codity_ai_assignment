# Design Decisions

## Database

- **PostgreSQL**: Chosen for relational integrity, JSONB support (job payload), and mature locking primitives (`FOR UPDATE SKIP LOCKED`).
- **Prisma ORM**: Provides type-safe queries, automatic migrations, and client SDK. Keeps schema as single source of truth.
- **CUID IDs**: Human-readable, URL-safe identifiers for correlation across systems.

## Backend

- **Fastify**: High-performance, low-overhead Node.js framework. Plugin architecture allows clean route separation.
- **Token Auth**: JWT with stateless verification. `X-Project-Id` header avoids unnecessary project lookup on every request.
- **Redis for Scheduler Lock**: Prevents multiple backend instances from processing the same scheduled jobs. Lock has a TTL (`EX`) so crashed releases don't leave stale locks.
- **No message broker**: Job dispatch happens via DB polling. This keeps the architecture simple and is acceptable for moderate throughput. Redis could be added for high-throughput pub/sub.

## Worker

- **Polling with SQL**: Workers poll DB directly using `FOR UPDATE SKIP LOCKED`. This eliminates a broker layer while ensuring atomic claim semantics.
- **Stale claim recovery**: Jobs claimed for >5 min without running are re-queued by the scheduler tick.
- **Graceful shutdown**: Waits up to 30s for active jobs to complete before exiting.
- **Heartbeat via REST**: Simpler initial implementation than WebSocket. Could be swapped for WebSocket in worker-2.0.

## Retry Strategy

- Computed at claim time using base delay from queue config, allowing operators to tune per-queue.
- Exponential backoff is capped at `maxBackoffMs` to prevent runaway delays.

## Frontend

- **React SPA**: Familiar paradigm, good ecosystem for dashboards.
- **TanStack Query**: Efficient caching, background refetching (workers auto-refresh every 5s).
- **Tailwind CSS**: Utility-first, no CSS build step overhead.
- **Axios**: Interceptors centralize auth header injection and 401 redirect.

## Concurrency & Consistency

- Claim uses a single-row CTE with `FOR UPDATE SKIP LOCKED` to avoid double-claim.
- Retry and DLQ transitions run in Prisma `$transaction` to maintain invariants.
- Project-scoped queries via `projectId` filter enforced at middleware level, not just UI.

## Trade-offs

- **Why no BullMQ/Bull?** Build-it-yourself approach demonstrates deeper understanding of concurrency semantics, lock-free queue math, and distributed systems primitives required for the assignment.
- **Why not event-driven WebSocket for everything?** REST + polling is more debuggable and easier to test. WebSockets are used only for worker heartbeat streams.
- **Why CUID vs UUID?** CUID strings are orderable by creation time when sorted lexicographically, useful for cursor-based pagination.

## Scalability

- Queue sharding can be added by adding a `shardId` column and routing workers.
- Distributed locking via Redis could replace database locks for cross-service coordination.
- Workflow dependencies (orchestration graphs) are supported in schema and can be executed by the scheduler tick.
