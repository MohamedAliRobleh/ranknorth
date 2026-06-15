// Plan enforcement middleware.
//
// `requireActiveSubscription` blocks tenants whose subscription has lapsed or
// whose trial has expired. `enforceLimit(resource)` checks current usage
// against the tenant's plan limits before allowing creation of a new resource.

import { createMiddleware } from "hono/factory";
import { prisma } from "../lib/prisma.js";
import { PLAN_LIMITS } from "../config/plans.js";
import type { AppEnv } from "../types.js";

const ACTIVE_STATUSES = new Set(["TRIALING", "ACTIVE"]);

export const requireActiveSubscription = createMiddleware<AppEnv>(
  async (c, next) => {
    const org = c.get("org");

    if (!ACTIVE_STATUSES.has(org.subscriptionStatus)) {
      return c.json(
        { error: "Subscription inactive", code: "SUBSCRIPTION_INACTIVE" },
        402,
      );
    }

    if (
      org.subscriptionStatus === "TRIALING" &&
      org.trialEndsAt &&
      org.trialEndsAt.getTime() < Date.now()
    ) {
      return c.json(
        { error: "Trial expired", code: "TRIAL_EXPIRED" },
        402,
      );
    }

    await next();
  },
);

type LimitedResource = "project" | "keyword" | "user";

export function enforceLimit(resource: LimitedResource) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const org = c.get("org");
    const limits = PLAN_LIMITS[org.plan];

    let current: number;
    let max: number;

    switch (resource) {
      case "project":
        current = await prisma.project.count({
          where: { organizationId: org.id },
        });
        max = limits.maxProjects;
        break;
      case "keyword":
        current = await prisma.keyword.count({
          where: { organizationId: org.id },
        });
        max = limits.maxKeywords;
        break;
      case "user":
        current = await prisma.organizationUser.count({
          where: { organizationId: org.id },
        });
        max = limits.maxUsers;
        break;
    }

    if (current >= max) {
      return c.json(
        {
          error: `Plan limit reached for ${resource}s`,
          code: "PLAN_LIMIT_REACHED",
          limit: max === Number.POSITIVE_INFINITY ? null : max,
          current,
          plan: org.plan,
        },
        403,
      );
    }

    await next();
  });
}
