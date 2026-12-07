FROM node:22-bookworm-slim AS builder

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates python3 make g++ && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json tsconfig.json ./
COPY vendor ./vendor
COPY packages ./packages
COPY apps/api ./apps/api
COPY apps/web/package.json ./apps/web/package.json
COPY apps/admin/package.json ./apps/admin/package.json
COPY scripts ./scripts

RUN npm ci
RUN npm run build -w @manaratak/api

FROM node:22-bookworm-slim AS runtime

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/infrastructure/package.json ./packages/infrastructure/package.json
COPY --from=builder /app/packages/infrastructure/prisma ./packages/infrastructure/prisma
COPY --from=builder /app/packages/infrastructure/assets ./packages/infrastructure/assets
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json

RUN mkdir -p /app/storage && chown -R node:node /app/storage /app/apps/api/dist

USER node

EXPOSE 3000

CMD ["node", "apps/api/dist/server.cjs"]
