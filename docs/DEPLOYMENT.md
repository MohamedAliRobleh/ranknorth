# RankNorth — Deployment Guide

Production topology: **Vercel** (web) · **Railway** (API + workers + Redis) ·
**Neon** (Postgres). Allow ~45 min for a first deploy.

```
                    ┌─────────────┐
   Browser ───────▶ │   Vercel    │  apps/web (Vite SPA)
                    │  (frontend) │  /api/* proxied → Railway API
                    └──────┬──────┘
                           │ HTTPS
                    ┌──────▼──────┐     ┌──────────────┐
                    │   Railway   │────▶│ Railway Redis│
                    │  API service│     └──────▲───────┘
                    │  Worker svc │────────────┘ (BullMQ)
                    └──────┬──────┘
                           │ SQL
                    ┌──────▼──────┐
                    │    Neon     │  Postgres (branches: dev / prod)
                    └─────────────┘
```

---

## 1. Provision external services

Create accounts and capture the secrets for `.env` (see `.env.example`).

| Service | What to create | Env vars |
| --- | --- | --- |
| **Neon** | A project + a `prod` branch. Copy the pooled and direct connection strings. | `DATABASE_URL` (pooled), `DIRECT_URL` (direct) |
| **Clerk** | An application with **Organizations** enabled. | `CLERK_SECRET_KEY`, `VITE_CLERK_PUBLISHABLE_KEY` |
| **Anthropic** | An API key. | `ANTHROPIC_API_KEY` (model `claude-sonnet-4-6`) |
| **DataForSEO** | API credentials. | `DATAFORSEO_LOGIN`, `DATAFORSEO_PASSWORD` |
| **Google Cloud** | OAuth client (Web), Search Console API enabled. Redirect URI = `https://<api-domain>/api/integrations/gsc/callback`. | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI` |
| **Stripe** | Account in live or test mode (price IDs created in step 4). | `STRIPE_SECRET_KEY`, `VITE_STRIPE_PUBLISHABLE_KEY` |
| **Railway** | Project with a **Redis** plugin. | `REDIS_URL` (from the plugin) |

---

## 2. Database migration

From your machine with `DATABASE_URL` + `DIRECT_URL` pointing at the Neon **prod** branch:

```bash
pnpm install
pnpm db:generate
pnpm --filter @ranknorth/db migrate:deploy   # applies migrations to prod
# (optional) pnpm --filter @ranknorth/db seed
```

> First time only: generate the initial migration on a dev branch with
> `pnpm db:migrate`, commit `packages/db/prisma/migrations/`, then use
> `migrate:deploy` everywhere else.

---

## 3. Deploy the API + workers (Railway)

Both run from one Docker image (`apps/api/Dockerfile`, Playwright base).

1. **API service** — New service → Deploy from repo. Railway picks up `railway.json`
   (Dockerfile build, healthcheck `/health`). Start command: `pnpm --filter @ranknorth/api start`.
2. **Worker service** — Add a second service from the **same repo/image**, start
   command `pnpm --filter @ranknorth/api worker:start`. No public domain needed.
3. **Redis** — Add the Redis plugin; reference `REDIS_URL` in both services.
4. Set **all** non-`VITE_` env vars (table above) on both services. Set
   `APP_URL=https://<your-vercel-domain>` and `API_PORT=8787`.
5. Note the API public domain (e.g. `https://ranknorth-api.up.railway.app`).

---

## 4. Stripe products + prices

With `STRIPE_SECRET_KEY` set locally:

```bash
pnpm --filter @ranknorth/api exec tsx --env-file=../../.env src/scripts/stripe-setup.ts
```

Copy the printed `STRIPE_PRICE_STARTER/PRO/AGENCY` into the Railway API + worker env.

---

## 5. Deploy the web app (Vercel)

1. Import the repo. **Root Directory = `apps/web`**; `apps/web/vercel.json` handles
   the monorepo build (`pnpm db:generate && build`) and SPA rewrites.
2. Set env vars: `VITE_CLERK_PUBLISHABLE_KEY`, `VITE_STRIPE_PUBLISHABLE_KEY`,
   `VITE_API_URL=https://<api-domain>`, `VITE_APP_URL=https://<web-domain>`.
3. Deploy and note the web domain. Update Railway's `APP_URL` to match, and add
   the web domain to Clerk's allowed origins.

> The SPA calls the API at `VITE_API_URL`. CORS on the API is locked to `APP_URL`,
> so these two must agree.

---

## 6. Configure webhooks

| Source | Endpoint | Events | Secret env |
| --- | --- | --- | --- |
| **Clerk** | `https://<api-domain>/api/webhooks/clerk` | `organization.*`, `organizationMembership.*` | `CLERK_WEBHOOK_SECRET` |
| **Stripe** | `https://<api-domain>/api/webhooks/stripe` | `checkout.session.completed`, `customer.subscription.*`, `invoice.payment_failed` | `STRIPE_WEBHOOK_SECRET` |

Add each signing secret to the Railway API service and redeploy.

---

## 7. Post-deploy verification

```bash
curl https://<api-domain>/health           # → {"status":"ok",...}
curl -o /dev/null -w "%{http_code}\n" https://<api-domain>/api/me   # → 401 (no token)
```

Then in the browser: sign up → create an organization (14-day trial starts) →
create a site → add keywords → run an audit → check recommendations appear →
open Settings → start a Stripe checkout (test card `4242 4242 4242 4242`).

Confirm in Stripe/Clerk dashboards that webhook deliveries return `200`.

---

## CI/CD

`.github/workflows/ci.yml` runs install → `db:generate` → typecheck → build on every
push/PR. Connect Vercel and Railway to the repo for automatic deploys on merge to
`main`; both build the same way the CI does.

## Rollback

- **Web** — Vercel → Deployments → promote a previous deployment.
- **API/workers** — Railway → Deployments → redeploy a previous build.
- **Database** — Neon branch point-in-time restore; never edit prod data manually.

## Operational notes

- Workers retry failed jobs 3× with exponential backoff; check Railway worker logs.
- Rate limiting is 120 req/min per organization and fails open if Redis is down.
- Daily rank tracking: add a Railway cron (or `node-cron`) that enqueues
  `rankQueue` jobs per project — left as a scheduled trigger to configure per ops policy.
