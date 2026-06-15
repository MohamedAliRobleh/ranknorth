# Single image for both the API server and the BullMQ workers.
# Built from the monorepo root context: `docker build -f apps/api/Dockerfile .`
# Uses the Playwright base so crawl workers (Phase 3) have browsers preinstalled.
FROM mcr.microsoft.com/playwright:v1.49.1-noble AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable
WORKDIR /app

# ── Dependencies ──────────────────────────────────────────────
FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/db/package.json packages/db/
COPY apps/api/package.json apps/api/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile

# ── Build ─────────────────────────────────────────────────────
FROM deps AS build
COPY . .
RUN pnpm --filter @ranknorth/db generate \
    && pnpm --filter @ranknorth/api build

# ── Runtime ───────────────────────────────────────────────────
FROM build AS runtime
ENV NODE_ENV=production
EXPOSE 8787
# Override with `worker:start` for the worker service on Railway.
CMD ["pnpm", "--filter", "@ranknorth/api", "start"]
