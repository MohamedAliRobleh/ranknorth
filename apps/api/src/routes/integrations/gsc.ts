// Google Search Console routes.
//   gscRoute         -> tenant-scoped (mounted under the authed /api group)
//   gscCallbackRoute -> public OAuth redirect target (no session; trusts signed state)

import { Hono } from "hono";
import { prisma } from "../../lib/prisma.js";
import { env } from "../../lib/env.js";
import { createState, verifyState } from "../../lib/oauthState.js";
import {
  getAuthUrl,
  connectAccount,
  listSites,
  getSearchAnalytics,
  GscError,
} from "../../services/gsc.js";
import type { AppEnv } from "../../types.js";

export const gscRoute = new Hono<AppEnv>();

gscRoute.get("/connect", (c) => {
  const org = c.get("org");
  try {
    return c.json({ url: getAuthUrl(createState(org.id)) });
  } catch (err) {
    if (err instanceof GscError) return c.json({ error: err.message }, 400);
    throw err;
  }
});

gscRoute.get("/status", async (c) => {
  const org = c.get("org");
  const integration = await prisma.integration.findUnique({
    where: {
      organizationId_provider: {
        organizationId: org.id,
        provider: "GOOGLE_SEARCH_CONSOLE",
      },
    },
  });
  return c.json({ connected: !!integration });
});

gscRoute.get("/sites", async (c) => {
  const org = c.get("org");
  try {
    return c.json({ sites: await listSites(org.id) });
  } catch (err) {
    if (err instanceof GscError) return c.json({ error: err.message }, 400);
    throw err;
  }
});

gscRoute.get("/analytics", async (c) => {
  const org = c.get("org");
  const siteUrl = c.req.query("siteUrl");
  if (!siteUrl) return c.json({ error: "siteUrl is required" }, 400);
  const days = Number(c.req.query("days") ?? 28);
  try {
    return c.json({ rows: await getSearchAnalytics(org.id, siteUrl, days) });
  } catch (err) {
    if (err instanceof GscError) return c.json({ error: err.message }, 400);
    throw err;
  }
});

gscRoute.delete("/", async (c) => {
  const org = c.get("org");
  await prisma.integration.deleteMany({
    where: { organizationId: org.id, provider: "GOOGLE_SEARCH_CONSOLE" },
  });
  return c.body(null, 204);
});

// ── Public OAuth callback ─────────────────────────────────────
export const gscCallbackRoute = new Hono();

gscCallbackRoute.get("/", async (c) => {
  const code = c.req.query("code");
  const state = c.req.query("state");
  if (!code || !state) {
    return c.redirect(`${env.APP_URL}/settings?gsc=error`);
  }

  const organizationId = verifyState(state);
  if (!organizationId) {
    return c.redirect(`${env.APP_URL}/settings?gsc=invalid_state`);
  }

  try {
    await connectAccount(organizationId, code);
    return c.redirect(`${env.APP_URL}/settings?gsc=connected`);
  } catch {
    return c.redirect(`${env.APP_URL}/settings?gsc=error`);
  }
});
