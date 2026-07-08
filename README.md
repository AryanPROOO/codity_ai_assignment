# Distributed Job Scheduler

A production-inspired distributed job scheduling platform built with TypeScript, PostgreSQL, Redis, and React. It supports immediate, delayed, scheduled, cron, and batch jobs across multiple workers.

## Quick Start

### Prerequisites

- Node.js 20+
- PostgreSQL 16+
- Redis 7+
- npm 10+

### Setup

```bash
# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Start Postgres and Redis
docker compose up -d postgres redis

# Run migrations and seed
npm run db:migrate
npm run db:seed

# Start dev servers (backend + frontend + worker)
npm run dev
```

Access the frontend at `http://localhost:3000`.
Default dev user: `admin@acme.com` / `admin123`.

## Architecture

```
┌─────────────┐     ┌──────────────┐     ┌──────────────┐
│   Frontend  │────▶│   Backend    │────▶│  PostgreSQL  │
│ React + TS  │◀────│ Fastify + TS │◀────│              │
└─────────────┘     └──────────────┘     └──────────────┘
                            │                    ▲
                            │     ┌──────────────┘
                     ┌──────▼──────▼───────┐
                     │      Redis          │
                     │  (scheduler locks)  │
                     └─────────────────────┘
                            │
                     ┌──────▼──────▼───────┐
                     │      Worker(s)      │
                     │ Node.js poller      │
                     └─────────────────────┘
```

## Project Structure

```
scheduler/
├── apps/
│   ├── backend/         # Fastify REST API + WebSocket
│   ├── frontend/        # React SPA (Vite + Tailwind)
│   └── worker/          # Job polling + execution worker
├── packages/
│   ├── db/              # Prisma schema + migrations + seed
│   └── shared/          # Zod schemas + constants
├── docs/
│   └── API.md           # API reference
├── .env.example
├── docker-compose.yml
└── package.json
```

## Key Features

- JWT authentication with multi-org, multi-project RBAC
- Queue management: priority, concurrency, retry policy, pause/resume
- Job types: IMMEDIATE, DELAYED, SCHEDULED, CRON, BATCH
- Atomic job claiming with `FOR UPDATE SKIP LOCKED`
- Retry strategies: FIXED, LINEAR, EXPONENTIAL backoff
- Dead Letter Queue with one-click retry
- Distributed scheduler lock (Redis) for scheduled/cron triggers
- Worker heartbeats and graceful shutdown
- WebSocket real-time updates
- Responsive dashboard with throughput charts
- Rate limiting (application-level)

## Commands

```bash
npm run dev              # Start backend, worker, and frontend
npm run dev:backend      # Start backend only
npm run dev:worker       # Start worker only
npm run dev:frontend     # Start frontend only
npm run build            # Build all workspaces
npm run db:migrate       # Apply migrations
npm run db:migrate:dev   # Create and apply migration
npm run db:seed          # Seed database
npm run db:studio        # Open Prisma Studio
npm run lint             # Run ESLint
npm run typecheck        # Run TypeScript compiler
npm test                 # Run vitest tests
```

## API

See [`docs/API.md`](./docs/API.md) for full endpoint reference.

## CI

GitHub Actions workflow (`.github/workflows/ci.yml`) runs lint, typecheck, tests, and build on every push/PR.

## Known Limitations

- WebSocket UI for real-time job updates is not implemented yet
- Rate limiting is application-level, not at the edge/proxy
- Test coverage is minimal: only shared schemas and two backend route tests
- Cron expressions are simplified (minute-level granularity only)
- No full-text search or advanced job filtering beyond current query params
- Dockerfiles exist for reference but local dev runs via `npm run dev`

## Contributing

See [`CONTRIBUTING.md`](./CONTRIBUTING.md).

## License

MIT
