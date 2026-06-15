// Tenant resolution middleware. Maps the Clerk organization from the session to
// our internal Organization row and attaches it to the context, so every
// downstream query can scope by `c.get("org").id`.
//
// The Clerk webhook (routes/webhooks/clerk.ts) is the primary creator of orgs;
// this middleware lazily provisions a row if the webhook hasn't landed yet,
// guaranteeing the request always has a valid tenant.

import { createMiddleware } from "hono/factory";
import { prisma } from "../lib/prisma.js";
import { clerkClient } from "../lib/clerk.js";
import { TRIAL_DAYS } from "../config/plans.js";
import type { AppEnv } from "../types.js";

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "org"
  );
}

export const requireTenant = createMiddleware<AppEnv>(async (c, next) => {
  const { clerkOrgId, userId } = c.get("auth");

  let org = await prisma.organization.findUnique({
    where: { clerkOrgId },
  });

  // Defensive lazy-provisioning: webhook may not have arrived yet.
  if (!org) {
    const clerkOrg = await clerkClient.organizations.getOrganization({
      organizationId: clerkOrgId,
    });

    const baseSlug = slugify(clerkOrg.slug ?? clerkOrg.name);
    org = await prisma.organization.upsert({
      where: { clerkOrgId },
      update: {},
      create: {
        clerkOrgId,
        name: clerkOrg.name,
        slug: await uniqueSlug(baseSlug),
        trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000),
        users: {
          create: { clerkUserId: userId, role: "OWNER" },
        },
      },
    });
  }

  c.set("org", org);
  await next();
});

// Ensures slug uniqueness by appending a numeric suffix on collision.
async function uniqueSlug(base: string): Promise<string> {
  let candidate = base;
  let n = 1;
  while (await prisma.organization.findUnique({ where: { slug: candidate } })) {
    candidate = `${base}-${n++}`;
  }
  return candidate;
}
