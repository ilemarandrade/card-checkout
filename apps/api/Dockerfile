# Build context is the repository root (pnpm workspace):
#   docker build -f apps/api/Dockerfile --target prod .

# ---- manifests: everything pnpm needs to resolve the workspace ----
FROM node:22 AS base
ENV CI=true
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY infra/package.json infra/package.json
COPY scripts/content-guard/package.json scripts/content-guard/package.json
COPY scripts/project-status/package.json scripts/project-status/package.json

# ---- dev: sources are mounted by docker compose ----
FROM base AS dev
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY tsconfig.base.json ./
COPY apps/api apps/api
# --ignore-scripts skips the postinstall, so the client is generated here
RUN pnpm --filter ./apps/api exec prisma generate
WORKDIR /repo/apps/api
EXPOSE 3000
CMD ["pnpm", "exec", "nest", "start", "--watch"]

# ---- build: compile to dist ----
FROM dev AS build
RUN pnpm exec nest build

# ---- prod: last stage on purpose (Railway builds the last one) ----
FROM node:22-alpine AS prod
ENV NODE_ENV=production CI=true
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY infra/package.json infra/package.json
COPY scripts/content-guard/package.json scripts/content-guard/package.json
COPY scripts/project-status/package.json scripts/project-status/package.json
RUN apk add --no-cache openssl
RUN pnpm install --frozen-lockfile --prod --ignore-scripts --filter ./apps/api
COPY apps/api/prisma apps/api/prisma
RUN pnpm --filter ./apps/api exec prisma generate
COPY --from=build /repo/apps/api/dist apps/api/dist
COPY apps/api/docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh && chown -R node:node /repo
USER node
WORKDIR /repo/apps/api
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=5 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3000}/api/health" >/dev/null || exit 1
ENTRYPOINT ["/entrypoint.sh"]
