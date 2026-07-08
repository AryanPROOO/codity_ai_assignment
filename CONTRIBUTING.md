# Contributing

## Prerequisites

- Node.js 20+
- PostgreSQL 16+
- Redis 7+
- npm 10+

## Setup

```bash
git clone <repo-url>
cd scheduler
cp .env.example .env
```

Update `.env` with your local database credentials.

## Install dependencies

```bash
npm install
```

## Start infrastructure

```bash
docker compose up -d postgres redis
```

## Database

```bash
npm run db:migrate
npm run db:seed
```

## Run dev servers

```bash
npm run dev
```

| Command                | Runs                        |
| ---------------------- | --------------------------- |
| `npm run dev`          | backend + worker + frontend |
| `npm run dev:backend`  | Fastify API only            |
| `npm run dev:worker`   | Job worker only             |
| `npm run dev:frontend` | React app only              |

## Scripts

| Script                   | Description                          |
| ------------------------ | ------------------------------------ |
| `npm run lint`           | Run ESLint                           |
| `npm run typecheck`      | TypeScript compiler check            |
| `npm run build`          | Build all workspaces                 |
| `npm run test`           | Run vitest                           |
| `npm run db:studio`      | Open Prisma Studio                   |

## Project structure

```
apps/
  backend/        Fastify REST API + WebSocket
  frontend/       React SPA (Vite + Tailwind)
  worker/         Job polling + execution worker
packages/
  db/             Prisma schema, migrations, seed
  shared/         Zod schemas + constants
docs/
  API.md          API reference
```

## Pull request checklist

- Run `npm run lint` and `npm run typecheck`
- Add tests for new routes/features when possible
- Update `docs/API.md` if endpoints change
- Keep commits small and descriptive
