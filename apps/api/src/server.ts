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
import { clerkWebhook } from "./routes/webhooks/clerk.js";
import { meRoute } from "./routes/me.js";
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

// Webhooks must be registered BEFORE auth (no session, raw signature verified).
app.route("/api/webhooks/clerk", clerkWebhook);

// ── Authenticated, tenant-scoped API ──────────────────────────
const api = new Hono<AppEnv>();
api.use("*", requireAuth);
api.use("*", requireTenant);

api.route("/me", meRoute);
// Mounted in later phases (all already tenant-scoped):
//   api.route("/projects", projectsRoute);   // Phase 6
//   api.route("/keywords", keywordsRoute);    // Phase 3
//   api.route("/audits", auditsRoute);        // Phase 3
//   api.route("/rankings", rankingsRoute);    // Phase 3
//   api.route("/ai", aiRoute);                // Phase 4
//   api.route("/billing", billingRoute);      // Phase 5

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
