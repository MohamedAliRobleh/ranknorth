// Stripe integration — subscriptions, customer portal, and Stripe↔Neon sync.
// Owner: Jordan Lee.

import Stripe from "stripe";
import { prisma } from "../lib/prisma.js";
import { env } from "../lib/env.js";
import type { Organization, Plan, SubscriptionStatus } from "@ranknorth/db";

export const stripe = new Stripe(env.STRIPE_SECRET_KEY);

export class StripeNotConfiguredError extends Error {
  constructor() {
    super("Stripe price IDs are not configured");
    this.name = "StripeNotConfiguredError";
  }
}

// ── Plan ↔ Stripe price mapping ───────────────────────────────

function priceIdFor(plan: Plan): string | undefined {
  switch (plan) {
    case "STARTER":
      return env.STRIPE_PRICE_STARTER;
    case "PRO":
      return env.STRIPE_PRICE_PRO;
    case "AGENCY":
      return env.STRIPE_PRICE_AGENCY;
  }
}

export function planForPriceId(priceId: string | undefined): Plan | null {
  if (!priceId) return null;
  if (priceId === env.STRIPE_PRICE_STARTER) return "STARTER";
  if (priceId === env.STRIPE_PRICE_PRO) return "PRO";
  if (priceId === env.STRIPE_PRICE_AGENCY) return "AGENCY";
  return null;
}

// Maps Stripe's subscription status to our enum.
export function mapStatus(status: Stripe.Subscription.Status): SubscriptionStatus {
  switch (status) {
    case "trialing":
      return "TRIALING";
    case "active":
      return "ACTIVE";
    case "past_due":
      return "PAST_DUE";
    case "unpaid":
      return "UNPAID";
    case "canceled":
    case "incomplete_expired":
      return "CANCELED";
    default:
      return "PAST_DUE";
  }
}

// ── Customer + sessions ───────────────────────────────────────

/** Returns the org's Stripe customer id, creating the customer if needed. */
export async function ensureCustomer(org: Organization): Promise<string> {
  if (org.stripeCustomerId) return org.stripeCustomerId;

  const customer = await stripe.customers.create({
    name: org.name,
    metadata: { organizationId: org.id },
  });

  await prisma.organization.update({
    where: { id: org.id },
    data: { stripeCustomerId: customer.id },
  });
  return customer.id;
}

export async function createCheckoutSession(
  org: Organization,
  plan: Plan,
): Promise<string> {
  const priceId = priceIdFor(plan);
  if (!priceId) throw new StripeNotConfiguredError();

  const customerId = await ensureCustomer(org);

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    client_reference_id: org.id,
    subscription_data: { metadata: { organizationId: org.id } },
    success_url: `${env.APP_URL}/settings?billing=success`,
    cancel_url: `${env.APP_URL}/settings?billing=cancelled`,
  });

  if (!session.url) throw new Error("Stripe did not return a checkout URL");
  return session.url;
}

export async function createPortalSession(org: Organization): Promise<string> {
  const customerId = await ensureCustomer(org);
  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: `${env.APP_URL}/settings`,
  });
  return session.url;
}

// ── Sync ──────────────────────────────────────────────────────

/** Reconciles an Organization with a Stripe subscription (status, plan, trial). */
export async function syncSubscription(subscription: Stripe.Subscription): Promise<void> {
  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id;

  const priceId = subscription.items.data[0]?.price.id;
  const plan = planForPriceId(priceId);

  await prisma.organization.updateMany({
    where: { stripeCustomerId: customerId },
    data: {
      stripeSubscriptionId: subscription.id,
      subscriptionStatus: mapStatus(subscription.status),
      ...(plan ? { plan } : {}),
      trialEndsAt: subscription.trial_end
        ? new Date(subscription.trial_end * 1000)
        : null,
    },
  });
}
