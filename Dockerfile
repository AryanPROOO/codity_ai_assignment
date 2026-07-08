FROM node:20-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/db/prisma ./packages/db/prisma
COPY packages ./packages
COPY apps ./apps
RUN npm ci

FROM node:20-slim AS build-base
WORKDIR /app
COPY package.json package-lock.json ./
COPY --from=deps /app/node_modules ./node_modules
COPY packages/db/prisma ./packages/db/prisma
COPY tsconfig.json ./
COPY packages ./packages
COPY apps/backend/tsconfig.json ./apps/backend/
COPY apps/frontend/tsconfig.json ./apps/frontend/
COPY apps/frontend/tsconfig.node.json ./apps/frontend/
COPY apps/worker/tsconfig.json ./apps/worker/
RUN npm run build

FROM node:20-slim AS backend-runtime
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build-base /app/dist ./dist
COPY --from=build-base /app/apps/backend/dist ./apps/backend/dist
COPY --from=build-base /app/packages ./packages
COPY packages/db/prisma ./packages/db/prisma
EXPOSE 4000
CMD ["node", "apps/backend/dist/index.js"]

FROM node:20-slim AS frontend-runtime
WORKDIR /app
COPY --from=build-base /app/apps/frontend/dist ./dist
RUN npm install -g serve
EXPOSE 3000
CMD ["sh", "-c", "VITE_API_BASE=${VITE_API_BASE:-http://localhost:4000/api} npx serve -s dist -l 3000"]

FROM node:20-slim AS worker-runtime
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build-base /app/dist ./dist
COPY --from=build-base /app/apps/worker/dist ./apps/worker/dist
COPY --from=build-base /app/packages ./packages
EXPOSE 4000
CMD ["node", "apps/worker/dist/index.js"]
