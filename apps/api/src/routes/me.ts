// Returns the authenticated user's organization, plan, limits and live usage.
// Protected by requireAuth + requireTenant (mounted in server.ts).

import { Hono } from "hono";
import { prisma } from "../lib/prisma.js";
import { PLAN_LIMITS } from "../config/plans.js";
import type { AppEnv } from "../types.js";

export const meRoute = new Hono<AppEnv>();

meRoute.get("/", async (c) => {
  const { userId, orgRole } = c.get("auth");
  const org = c.get("org");
  const limits = PLAN_LIMITS[org.plan];

  const [projects, keywords, users] = await Promise.all([
    prisma.project.count({ where: { organizationId: org.id } }),
    prisma.keyword.count({ where: { organizationId: org.id } }),
    prisma.organizationUser.count({ where: { organizationId: org.id } }),
  ]);

  return c.json({
    user: { id: userId, role: orgRole },
    organization: {
      id: org.id,
      name: org.name,
      slug: org.slug,
      plan: org.plan,
      subscriptionStatus: org.subscriptionStatus,
      trialEndsAt: org.trialEndsAt,
    },
    limits: {
      maxProjects: nullableInfinity(limits.maxProjects),
      maxKeywords: nullableInfinity(limits.maxKeywords),
      maxUsers: nullableInfinity(limits.maxUsers),
      pdfReports: limits.pdfReports,
      whiteLabel: limits.whiteLabel,
    },
    usage: { projects, keywords, users },
  });
});

function nullableInfinity(n: number): number | null {
  return n === Number.POSITIVE_INFINITY ? null : n;
}
