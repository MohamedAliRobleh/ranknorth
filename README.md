# RankNorth

Multi-tenant SEO SaaS for the Canadian market (bilingual FR/EN). Built as a pnpm + Turborepo monorepo, deployable on **Vercel** (frontend) and **Railway** (backend + workers + Redis), backed by **Neon** PostgreSQL.

## Stack

| Layer       | Tech                                                          |
| ----------- | ------------------------------------------------------------- |
| Frontend    | React 18 · Vite · Tailwind CSS · Framer Motion · Zustand · react-i18next · Recharts |
| API         | Hono (Node.js) · Zod                                          |
| Auth        | Clerk (multi-tenant Organizations)                            |
| Database    | Neon PostgreSQL · Prisma ORM                                  |
| Jobs        | BullMQ · Redis · Playwright workers                           |
| AI          | Anthropic Claude (`claude-sonnet-4-6`)                        |
| SEO data    | DataForSEO · Google Search Console API                        |
| Billing     | Stripe (subscriptions, webhooks, customer portal)            |
| Deploy      | Vercel · Railway · GitHub Actions · Docker                    |

## Repository layout

```
ranknorth/
├── apps/
│   ├── web/      # React + Vite frontend
│   └── api/      # Hono backend + BullMQ workers
├── packages/
│   └── db/       # Shared Prisma schema + client (@ranknorth/db)
├── .github/workflows/ci.yml
└── turbo.json
```

## Prerequisites

- Node.js ≥ 20
- pnpm 11 (`npm i -g pnpm`)
- A Neon database, Clerk app, Stripe account, Anthropic API key, and Redis instance for full functionality.

## Getting started

```bash
pnpm install
cp .env.example .env          # fill in real values
pnpm db:generate              # generate Prisma client
pnpm db:migrate               # apply migrations to your Neon dev branch
pnpm db:seed                  # rich demo data (2 sites, ~4 weeks of rankings, audits)
pnpm dev                      # runs web + api together
```

- Web: http://localhost:5173
- API: http://localhost:8787 (health check at `/health`)

> **Env var note:** the frontend uses Vite, so browser-exposed variables use the `VITE_` prefix (not `NEXT_PUBLIC_`).

## Scripts

| Command             | Description                              |
| ------------------- | ---------------------------------------- |
| `pnpm dev`          | Run web + api in watch mode (Turborepo)  |
| `pnpm build`        | Build all packages                       |
| `pnpm typecheck`    | TypeScript check across the workspace    |
| `pnpm db:generate`  | Generate the Prisma client               |
| `pnpm db:migrate`   | Create/apply a dev migration             |
| `pnpm db:studio`    | Open Prisma Studio                       |
| `pnpm --filter @ranknorth/api worker` | Run the BullMQ workers (Phase 3+) |

## Multi-tenancy rules

1. Every DB query is scoped by `organizationId` — no exceptions.
2. No cross-tenant data access; the plan guard validates on every call.
3. All external API keys live in `.env`, accessed only by the backend.
4. The frontend never sees external API keys.

## Deployment

- **Frontend → Vercel:** `apps/web/vercel.json` configures the Vite build, SPA rewrites, and asset caching.
- **Backend → Railway:** `apps/api/Dockerfile` + `railway.json`. Deploy two services from the same image — one with `start` (API), one with `worker:start` (workers) — plus a Redis plugin.
- **Database → Neon:** use separate branches for dev/staging/prod.

## Build status

✅ **Phase 1 — Infrastructure**: monorepo, Prisma schema, shared DB client, Hono API (boots + health check verified), Vite/Tailwind frontend (builds), Docker/Railway/Vercel configs, GitHub Actions CI.

✅ **Phase 2 — Auth & Tenant**: Clerk auth middleware (`requireAuth`), tenant resolution + `organizationId` injection (`requireTenant`), plan enforcement (`requireActiveSubscription`, `enforceLimit`), Clerk webhook onboarding sync (org → 14-day trial, membership roles), `/api/me` tenant context. Frontend: ClerkProvider, sign-in/up, organization onboarding gate, authenticated app shell with org switcher + trial banner. Verified: API returns 401 unauth / 200 health; web builds with full auth flow.

✅ **Phase 3 — Core SEO Engine**: DataForSEO service (keyword metrics + SERP positions, Canada location), Playwright crawl engine (BFS on-page audit → weighted score + categorized issues, **verified against example.com**), Google Search Console per-tenant OAuth (signed state, token refresh, search analytics), BullMQ `crawlWorker` + `rankWorker` (retry 3× backoff, tenant-scoped). API routes: `/projects`, `/keywords` (batch + DataForSEO enrichment), `/audits` (trigger crawl), `/rankings` (trigger SERP check), `/integrations/gsc`. Verified: all routes 401-gated, GSC callback public 302, crawler produces real scores.

> **Local dev note:** run `npx playwright install chromium` once for the crawl worker. Production uses the Playwright Docker base image (already in `apps/api/Dockerfile`).

✅ **Phase 4 — AI Engine**: Claude service (`@anthropic-ai/sdk`, model `claude-sonnet-4-6`, adaptive thinking, structured JSON output via `output_config.format` — no prefill) generating prioritized bilingual FR/EN recommendations and intent-based keyword clusters. `aiWorker` (BullMQ) triggered automatically after each crawl, writes recommendations back to the report. API routes: `/ai/cluster` (persists cluster+intent per keyword), `/ai/audits/:id/recommend` (regenerate). Verified: typecheck, server boot, AI routes 401-gated. (Live Claude calls require a real `ANTHROPIC_API_KEY`.)

✅ **Phase 5 — Billing**: Stripe service (subscriptions, customer creation, plan↔price mapping, status sync), 3 plans (Starter 49 / Pro 99 / Agency 299 CAD/mo) via a one-time setup script (`src/scripts/stripe-setup.ts`). Stripe Checkout + Customer Portal routes (`/billing/checkout`, `/billing/portal`, `/billing/plans`). Webhook (`/webhooks/stripe`, signature-verified, pre-auth) syncs `subscriptionStatus`/`plan`/`trialEndsAt` to Neon on subscribe/update/cancel/payment-failure — consumed by the Phase 2 `planGuard`. Verified: typecheck, billing routes 401-gated, webhook rejects missing/invalid signatures (400). (Live flow requires real Stripe keys + `stripe listen`.)

✅ **Phase 6 — Frontend Dashboard**: Full bilingual (FR/EN) dashboard. i18n via react-i18next (persisted), UI design-system primitives (Button/Card/Badge/Modal/Spinner), Zustand active-project store, typed React Query hooks for every resource. Pages: **Dashboard** (KPIs + Recharts ranking trend + top movers), **Keywords** (table, batch add, rank check, AI cluster), **Audit** (run crawl, issues + AI recommendations, live polling), **Reports** (history + PDF export), **Settings** (org, plan cards + Stripe checkout/portal, GSC connect, language switch). Project selector + create modal in the top bar. Verified: typecheck (3/3), production build (2714 modules, 79 kB gzip). (Runtime rendering requires a real `VITE_CLERK_PUBLISHABLE_KEY`.)

✅ **Phase 7 — Polish & Production**: Redis-backed per-tenant **rate limiting** (120 req/min, fails open). Server-side **PDF export** (Playwright Chromium, plan-gated, white-label for Agency) wired to the Reports page. React **error boundary** with on-brand fallback. **Vercel Analytics** + Hono request logging + `/health` probe (monitoring). **Unit tests** (`node --test`) for OAuth state signing, plan limits, and Stripe status mapping — **8/8 pass**. Full **API documentation** (`docs/API.md`). Verified: typecheck 3/3, web build, tests 8/8, server boot clean (only Redis-down noise locally).

### Post-sprint hardening

- **Rich demo seed** (`packages/db/src/seed.ts`) — 2 sites (FR + EN), 15 keywords with metrics/intent/clusters, ~4 weeks of ranking history (powers the trend chart + top movers), and completed audit reports with issues + recommendations. The dashboard is tenant-scoped, so to see it live attach the data to **your** Clerk org:
  ```bash
  SEED_CLERK_ORG_ID=org_xxx pnpm db:seed   # org id from /api/me or the Clerk dashboard
  ```
  The `buildSeries` generator is unit-tested (4/4).
- **Daily SERP scheduler** (`workers/scheduler.ts`) — enqueues a rank check for every project once per day, guarded by a Redis day-key so only one worker instance runs the sweep.
- **Integration tests** — `src/app.test.ts` exercises the full Hono middleware stack in-process via `app.request()` (health, 401 gating, webhook signature rejection, public callback redirect, 404). **15/15 tests pass** (`pnpm --filter @ranknorth/api test`).
- **ESLint** — flat config (`eslint.config.mjs`) with typescript-eslint + React Hooks/Refresh rules; `pnpm lint` clean across all 3 packages.
- **Prettier** — `.prettierrc.json` (double quotes, semicolons, trailing commas, 90 cols); whole codebase formatted, `pnpm format:check` clean.
- **Pre-commit hook** — Husky + lint-staged run `eslint --fix` + `prettier --write` on staged files before each commit (`.husky/pre-commit`).
- **CI** — `.github/workflows/ci.yml` runs `install → db:generate → format:check → lint → typecheck → test → build` on every push/PR.
- **Docs** — [`docs/API.md`](docs/API.md) (endpoint reference) and [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) (step-by-step production deploy).

---

**All 7 phases complete.** Production-ready monorepo deployable to Vercel (web) + Railway (api/workers/Redis) + Neon (Postgres). Follow [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md): plug real credentials into `.env`, run `pnpm db:migrate`, run the Stripe setup script, configure webhooks, then deploy.
