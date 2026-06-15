// Billing routes — plan catalog, Stripe Checkout, and Customer Portal.
// Tenant-scoped (mounted under the authed /api group).

import { Hono } from "hono";
import { z } from "zod";
import { PLAN_LIMITS } from "../config/plans.js";
import {
  createCheckoutSession,
  createPortalSession,
  StripeNotConfiguredError,
} from "../services/stripe.js";
import type { AppEnv } from "../types.js";
import type { Plan } from "@ranknorth/db";

export const billingRoute = new Hono<AppEnv>();

const checkoutSchema = z.object({ plan: z.enum(["STARTER", "PRO", "AGENCY"]) });

billingRoute.get("/plans", (c) => {
  const plans = (Object.keys(PLAN_LIMITS) as Plan[]).map((plan) => ({
    plan,
    ...PLAN_LIMITS[plan],
    maxUsers:
      PLAN_LIMITS[plan].maxUsers === Number.POSITIVE_INFINITY
        ? null
        : PLAN_LIMITS[plan].maxUsers,
  }));
  return c.json({ plans });
});

billingRoute.post("/checkout", async (c) => {
  const org = c.get("org");
  const parsed = checkoutSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid body", issues: parsed.error.flatten() }, 400);
  }

  try {
    const url = await createCheckoutSession(org, parsed.data.plan);
    return c.json({ url });
  } catch (err) {
    if (err instanceof StripeNotConfiguredError) {
      return c.json({ error: err.message }, 400);
    }
    throw err;
  }
});

billingRoute.post("/portal", async (c) => {
  const org = c.get("org");
  const url = await createPortalSession(org);
  return c.json({ url });
});
