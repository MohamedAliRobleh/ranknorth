// Integration tests — exercise the full Hono middleware stack in-process via
// app.request(). No port binding, no external services required.

import { test } from "node:test";
import assert from "node:assert/strict";
import { app } from "./app.js";

test("GET /health returns ok", async () => {
  const res = await app.request("/health");
  assert.equal(res.status, 200);
  const body = (await res.json()) as { status: string };
  assert.equal(body.status, "ok");
});

test("authenticated routes reject unauthenticated requests with 401", async () => {
  for (const path of [
    "/api/me",
    "/api/projects",
    "/api/keywords",
    "/api/billing/plans",
  ]) {
    const res = await app.request(path);
    assert.equal(res.status, 401, `${path} should be 401`);
  }
});

test("audit trigger rejects unauthenticated POST with 401", async () => {
  const res = await app.request("/api/audits", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(res.status, 401);
});

test("Stripe webhook rejects a missing signature with 400", async () => {
  const res = await app.request("/api/webhooks/stripe", {
    method: "POST",
    body: "{}",
  });
  assert.equal(res.status, 400);
});

test("GSC OAuth callback is public and redirects (not 401)", async () => {
  const res = await app.request("/api/integrations/gsc/callback");
  assert.equal(res.status, 302);
  assert.match(res.headers.get("location") ?? "", /\/settings\?gsc=/);
});

test("unknown top-level routes return 404", async () => {
  const res = await app.request("/totally-unknown");
  assert.equal(res.status, 404);
});

test("unknown /api routes hit auth first (401, not 404)", async () => {
  const res = await app.request("/api/does-not-exist");
  assert.equal(res.status, 401);
});
