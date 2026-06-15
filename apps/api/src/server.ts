// RankNorth API — Hono server entrypoint.
// Owner: Priya Sharma (API) / Lena DevOps (security headers, CORS).

import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { logger } from "hono/logger";
import { env } from "./lib/env.js";

const app = new Hono();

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

// Route modules are mounted here as each phase lands them:
//   app.route("/api/projects", projectsRoute);   // Phase 2/6
//   app.route("/api/keywords", keywordsRoute);    // Phase 3
//   app.route("/api/audits", auditsRoute);        // Phase 3
//   app.route("/api/rankings", rankingsRoute);    // Phase 3
//   app.route("/api/ai", aiRoute);                // Phase 4
//   app.route("/api/billing", billingRoute);      // Phase 5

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
