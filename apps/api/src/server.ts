// RankNorth API — Hono server entrypoint.
// Owner: Priya Sharma (API) / Lena DevOps (security headers, CORS).

import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { logger } from "hono/logger";
import { env } from "./lib/env.js";
import { requireAuth } from "./middleware/auth.js";
import { requireTenant } from "./middleware/tenant.js";
import { rateLimit } from "./middleware/rateLimit.js";
import { clerkWebhook } from "./routes/webhooks/clerk.js";
import { stripeWebhook } from "./routes/webhooks/stripe.js";
import { billingRoute } from "./routes/billing.js";
import { meRoute } from "./routes/me.js";
import { projectsRoute } from "./routes/projects.js";
import { keywordsRoute } from "./routes/keywords.js";
import { auditsRoute } from "./routes/audits.js";
import { rankingsRoute } from "./routes/rankings.js";
import { gscRoute, gscCallbackRoute } from "./routes/integrations/gsc.js";
import { aiRoute } from "./routes/ai.js";
import type { AppEnv } from "./types.js";

const app = new Hono<AppEnv>();

app.use("*", logger());
app.use("*", secureHeaders());
app.use(
  "*",
  cors({
    origin: env.APP_URL,
    credentials: true,
    allowMethods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
  }),
);

// Health check (used by Railway / Vercel uptime probes).
app.get("/health", (c) =>
  c.json({ status: "ok", service: "ranknorth-api", time: new Date().toISOString() }),
);

app.get("/", (c) => c.json({ name: "RankNorth API", version: "0.1.0" }));

// Public routes (no session). Registered BEFORE the authed /api group so they
// match first: the Clerk webhook (raw signature) and the GSC OAuth callback
// (trusts the signed state token).
app.route("/api/webhooks/clerk", clerkWebhook);
app.route("/api/webhooks/stripe", stripeWebhook);
app.route("/api/integrations/gsc/callback", gscCallbackRoute);

// ── Authenticated, tenant-scoped API ──────────────────────────
const api = new Hono<AppEnv>();
api.use("*", requireAuth);
api.use("*", requireTenant);
api.use("*", rateLimit({ windowSec: 60, max: 120 })); // per-tenant, 120 req/min

api.route("/me", meRoute);
api.route("/projects", projectsRoute);
api.route("/keywords", keywordsRoute);
api.route("/audits", auditsRoute);
api.route("/rankings", rankingsRoute);
api.route("/integrations/gsc", gscRoute);
api.route("/ai", aiRoute);
api.route("/billing", billingRoute);

app.route("/api", api);

app.notFound((c) => c.json({ error: "Not found" }, 404));
app.onError((err, c) => {
  console.error("Unhandled error:", err);
  return c.json({ error: "Internal server error" }, 500);
});

const port = env.API_PORT;
serve({ fetch: app.fetch, port }, (info) => {
  console.info(`🚀 RankNorth API listening on http://localhost:${info.port}`);
});

export { app };
