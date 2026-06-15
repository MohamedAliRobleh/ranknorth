// Clerk webhook receiver — the source of truth for tenant onboarding.
//
// Events handled:
//   organization.created          -> create Organization (TRIALING, +14 days)
//   organization.updated          -> sync name/slug
//   organization.deleted          -> cascade-delete the tenant
//   organizationMembership.created -> add OrganizationUser (mapped role)
//   organizationMembership.deleted -> remove OrganizationUser
//
// Signature is verified with svix using CLERK_WEBHOOK_SECRET. The route must be
// mounted BEFORE auth middleware and read the raw body.

import { Hono } from "hono";
import { Webhook } from "svix";
import { prisma } from "../../lib/prisma.js";
import { env } from "../../lib/env.js";
import { TRIAL_DAYS } from "../../config/plans.js";
import type { UserRole } from "@ranknorth/db";

export const clerkWebhook = new Hono();

function mapRole(clerkRole: string | undefined): UserRole {
  switch (clerkRole) {
    case "org:admin":
      return "ADMIN";
    default:
      return "MEMBER";
  }
}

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

async function uniqueSlug(base: string, excludeClerkOrgId?: string): Promise<string> {
  let candidate = base;
  let n = 1;
  for (;;) {
    const existing = await prisma.organization.findUnique({
      where: { slug: candidate },
    });
    if (!existing || existing.clerkOrgId === excludeClerkOrgId) return candidate;
    candidate = `${base}-${n++}`;
  }
}

clerkWebhook.post("/", async (c) => {
  if (!env.CLERK_WEBHOOK_SECRET) {
    return c.json({ error: "Webhook secret not configured" }, 500);
  }

  const payload = await c.req.text();
  const headers = {
    "svix-id": c.req.header("svix-id") ?? "",
    "svix-timestamp": c.req.header("svix-timestamp") ?? "",
    "svix-signature": c.req.header("svix-signature") ?? "",
  };

  let evt: { type: string; data: Record<string, unknown> };
  try {
    const wh = new Webhook(env.CLERK_WEBHOOK_SECRET);
    evt = wh.verify(payload, headers) as typeof evt;
  } catch {
    return c.json({ error: "Invalid signature" }, 400);
  }

  const data = evt.data;

  switch (evt.type) {
    case "organization.created": {
      const clerkOrgId = data.id as string;
      const name = (data.name as string) ?? "Organization";
      const base = slugify((data.slug as string) ?? name);
      await prisma.organization.upsert({
        where: { clerkOrgId },
        update: {},
        create: {
          clerkOrgId,
          name,
          slug: await uniqueSlug(base, clerkOrgId),
          trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000),
        },
      });
      break;
    }

    case "organization.updated": {
      const clerkOrgId = data.id as string;
      const name = data.name as string;
      await prisma.organization.updateMany({
        where: { clerkOrgId },
        data: { name },
      });
      break;
    }

    case "organization.deleted": {
      const clerkOrgId = data.id as string;
      await prisma.organization.deleteMany({ where: { clerkOrgId } });
      break;
    }

    case "organizationMembership.created": {
      const org = data.organization as { id: string };
      const user = data.public_user_data as { user_id: string };
      const role = mapRole(data.role as string | undefined);
      const dbOrg = await prisma.organization.findUnique({
        where: { clerkOrgId: org.id },
      });
      if (dbOrg) {
        await prisma.organizationUser.upsert({
          where: {
            clerkUserId_organizationId: {
              clerkUserId: user.user_id,
              organizationId: dbOrg.id,
            },
          },
          update: { role },
          create: {
            clerkUserId: user.user_id,
            organizationId: dbOrg.id,
            role,
          },
        });
      }
      break;
    }

    case "organizationMembership.deleted": {
      const org = data.organization as { id: string };
      const user = data.public_user_data as { user_id: string };
      const dbOrg = await prisma.organization.findUnique({
        where: { clerkOrgId: org.id },
      });
      if (dbOrg) {
        await prisma.organizationUser.deleteMany({
          where: { clerkUserId: user.user_id, organizationId: dbOrg.id },
        });
      }
      break;
    }

    default:
      // Unhandled event types are acknowledged but ignored.
      break;
  }

  return c.json({ received: true });
});
