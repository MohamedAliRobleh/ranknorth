// Clerk authentication middleware. Verifies the request's session and exposes
// the authenticated user + active organization on the Hono context.
//
// Requests without a valid session, or without an active Clerk organization,
// are rejected before reaching any tenant-scoped handler.

import { createMiddleware } from "hono/factory";
import { clerkClient } from "../lib/clerk.js";
import { env } from "../lib/env.js";
import type { AppEnv } from "../types.js";

export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  let requestState;
  try {
    requestState = await clerkClient.authenticateRequest(c.req.raw, {
      authorizedParties: [env.APP_URL],
    });
  } catch {
    // Malformed/invalid tokens or unreachable Clerk -> treat as unauthenticated.
    return c.json({ error: "Unauthorized" }, 401);
  }

  if (!requestState.isSignedIn) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const auth = requestState.toAuth();
  if (!auth.userId) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  // A tenant context is mandatory: the user must have an active organization.
  if (!auth.orgId) {
    return c.json(
      { error: "No active organization", code: "NO_ACTIVE_ORG" },
      403,
    );
  }

  c.set("auth", {
    userId: auth.userId,
    clerkOrgId: auth.orgId,
    orgRole: auth.orgRole ?? null,
  });

  await next();
});
