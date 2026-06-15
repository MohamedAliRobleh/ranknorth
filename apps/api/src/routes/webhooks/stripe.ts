// Stripe webhook receiver — keeps Organization billing state in sync with Stripe.
//
// Events handled:
//   checkout.session.completed                  -> first sync after subscribe
//   customer.subscription.created / .updated     -> plan/status/trial sync
//   customer.subscription.deleted                -> mark CANCELED
//   invoice.payment_failed                       -> mark PAST_DUE
//
// Signature is verified against the raw body using STRIPE_WEBHOOK_SECRET.
// Must be mounted BEFORE auth and read the raw request body.

import { Hono } from "hono";
import type Stripe from "stripe";
import { prisma } from "../../lib/prisma.js";
import { env } from "../../lib/env.js";
import { stripe, syncSubscription } from "../../services/stripe.js";

export const stripeWebhook = new Hono();

stripeWebhook.post("/", async (c) => {
  if (!env.STRIPE_WEBHOOK_SECRET) {
    return c.json({ error: "Webhook secret not configured" }, 500);
  }

  const signature = c.req.header("stripe-signature");
  if (!signature) return c.json({ error: "Missing signature" }, 400);

  const payload = await c.req.text();

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      payload,
      signature,
      env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    return c.json({ error: "Invalid signature" }, 400);
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      if (session.subscription) {
        const subId =
          typeof session.subscription === "string"
            ? session.subscription
            : session.subscription.id;
        const subscription = await stripe.subscriptions.retrieve(subId);
        await syncSubscription(subscription);
      }
      break;
    }

    case "customer.subscription.created":
    case "customer.subscription.updated": {
      await syncSubscription(event.data.object);
      break;
    }

    case "customer.subscription.deleted": {
      const subscription = event.data.object;
      const customerId =
        typeof subscription.customer === "string"
          ? subscription.customer
          : subscription.customer.id;
      await prisma.organization.updateMany({
        where: { stripeCustomerId: customerId },
        data: { subscriptionStatus: "CANCELED" },
      });
      break;
    }

    case "invoice.payment_failed": {
      const invoice = event.data.object;
      const customerId =
        typeof invoice.customer === "string"
          ? invoice.customer
          : invoice.customer?.id;
      if (customerId) {
        await prisma.organization.updateMany({
          where: { stripeCustomerId: customerId },
          data: { subscriptionStatus: "PAST_DUE" },
        });
      }
      break;
    }

    default:
      // Unhandled events are acknowledged.
      break;
  }

  return c.json({ received: true });
});
