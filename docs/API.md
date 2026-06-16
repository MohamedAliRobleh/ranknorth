# RankNorth API Reference

Base URL: `${VITE_API_URL}` (default `http://localhost:8787`). All `/api/*` routes
except webhooks and the GSC OAuth callback require a Clerk session bearer token:

```
Authorization: Bearer <clerk-session-token>
```

Every authenticated request is scoped to the caller's active **organization**
(tenant). Cross-tenant access is impossible — every query filters by
`organizationId`. Authenticated routes are rate-limited to **120 requests/min
per organization** (`429` + `X-RateLimit-*` headers when exceeded).

## Conventions

- Bodies are JSON. Errors return `{ "error": string, "code"?: string }`.
- `401` unauthenticated · `402` subscription inactive/trial expired ·
  `403` plan limit / feature gate · `404` not found · `429` rate limited.

---

## Public

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Liveness probe → `{ status, service, time }` |
| `POST` | `/api/webhooks/clerk` | Clerk onboarding sync (svix-signed) |
| `POST` | `/api/webhooks/stripe` | Stripe billing sync (signature-verified) |
| `GET` | `/api/integrations/gsc/callback` | Google OAuth redirect target (signed state) |

## Tenant context

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/me` | Current user, organization, plan, limits, live usage |

## Projects

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/projects` | List projects (with keyword/audit counts) |
| `POST` | `/api/projects` | Create — `{ name, domain, language: "FR"\|"EN" }` (plan-limited) |
| `GET` | `/api/projects/:id` | Get one |
| `DELETE` | `/api/projects/:id` | Delete |

## Keywords

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/keywords?projectId=` | List with latest ranking |
| `POST` | `/api/keywords` | Batch create — `{ projectId, terms: string[] }` (DataForSEO-enriched, plan-limited) |
| `DELETE` | `/api/keywords/:id` | Delete |

## Audits

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/audits?projectId=` | List reports |
| `GET` | `/api/audits/:id` | Get one report (issues + recommendations) |
| `GET` | `/api/audits/:id/pdf` | PDF export (plan `pdfReports`; white-label for Agency) |
| `POST` | `/api/audits` | Trigger crawl — `{ projectId }` → `202`, enqueues crawl + AI |

## Rankings

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/rankings?projectId=&keywordId=` | Position history |
| `POST` | `/api/rankings/check` | Trigger SERP check — `{ projectId, keywordIds? }` → `202` |

## AI

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/ai/cluster` | Cluster a project's keywords by intent (persists cluster/intent) |
| `POST` | `/api/ai/audits/:id/recommend` | Regenerate recommendations → `202` |

## Integrations — Google Search Console

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/integrations/gsc/connect` | Returns `{ url }` to start OAuth |
| `GET` | `/api/integrations/gsc/status` | `{ connected: boolean }` |
| `GET` | `/api/integrations/gsc/sites` | Verified properties |
| `GET` | `/api/integrations/gsc/analytics?siteUrl=&days=` | Top queries |
| `DELETE` | `/api/integrations/gsc` | Disconnect |

## Billing

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/billing/plans` | Plan catalogue + limits |
| `POST` | `/api/billing/checkout` | `{ plan }` → `{ url }` Stripe Checkout |
| `POST` | `/api/billing/portal` | → `{ url }` Stripe Customer Portal |

---

## Async pipeline

```
POST /api/audits ──▶ crawlQueue ──▶ crawlWorker (Playwright)
                                       │ writes AuditReport
                                       ▼
                                    aiQueue ──▶ aiWorker (Claude)
                                                  │ writes recommendations
POST /api/rankings/check ─▶ rankQueue ─▶ rankWorker (DataForSEO SERP)
```

Workers run as a separate process (`pnpm --filter @ranknorth/api worker`) and
retry 3× with exponential backoff.
