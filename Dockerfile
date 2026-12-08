# syntax=docker/dockerfile:1.7

# ---------------------------------------------------------------------------
# Imagem base
# ---------------------------------------------------------------------------
FROM node:22-bookworm-slim AS base

ENV NODE_ENV=production \
    NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl dumb-init \
    && rm -rf /var/lib/apt/lists/*

# ---------------------------------------------------------------------------
# Dependências de desenvolvimento + build
# ---------------------------------------------------------------------------
FROM base AS deps

ENV NODE_ENV=development

COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS build

COPY tsconfig.json tsconfig.build.json ./
COPY prisma ./prisma
COPY src ./src

COPY tsconfig.json tsconfig.build.json ./
COPY prisma ./prisma
COPY src ./src
COPY scripts ./scripts
RUN npx prisma generate && npm run build


#RUN npx prisma generate && npm run build

# ---------------------------------------------------------------------------
# Imagem de execução
# ---------------------------------------------------------------------------
FROM base AS runtime

COPY package.json package-lock.json ./
RUN npm ci --omit=dev \
    && npm cache clean --force

COPY prisma/schema.prisma ./prisma/schema.prisma
RUN npx prisma generate

COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma/migrations ./prisma/migrations
COPY views ./views
COPY public ./public
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
COPY docker/wait-for-db.cjs /app/docker/wait-for-db.cjs

RUN chmod 0755 /usr/local/bin/entrypoint.sh \
    && groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs --home-dir /app --shell /usr/sbin/nologin plantoes \
    && chown -R plantoes:nodejs /app

USER plantoes

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/healthz').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["dumb-init", "--", "/usr/local/bin/entrypoint.sh"]
CMD ["node", "dist/src/server.js"]
