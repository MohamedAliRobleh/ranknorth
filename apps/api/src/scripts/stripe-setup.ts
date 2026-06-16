// One-time Stripe setup — creates the RankNorth products + monthly prices and
// prints the price IDs to paste into your environment.
//
//   pnpm --filter @ranknorth/api exec tsx --env-file=../../.env src/scripts/stripe-setup.ts
//
// Idempotent on products (looked up by metadata key); always creates fresh
// prices (Stripe prices are immutable). Owner: Jordan Lee.

import { stripe } from "../services/stripe.js";
import { PLAN_LIMITS } from "../config/plans.js";
import type { Plan } from "@ranknorth/db";

const PLAN_NAMES: Record<Plan, string> = {
  STARTER: "RankNorth Starter",
  PRO: "RankNorth Pro",
  AGENCY: "RankNorth Agency",
};

const ENV_KEYS: Record<Plan, string> = {
  STARTER: "STRIPE_PRICE_STARTER",
  PRO: "STRIPE_PRICE_PRO",
  AGENCY: "STRIPE_PRICE_AGENCY",
};

async function findOrCreateProduct(plan: Plan) {
  const existing = await stripe.products.search({
    query: `metadata['ranknorth_plan']:'${plan}'`,
  });
  if (existing.data[0]) return existing.data[0];

  return stripe.products.create({
    name: PLAN_NAMES[plan],
    metadata: { ranknorth_plan: plan },
  });
}

async function main() {
  const results: Record<string, string> = {};

  for (const plan of Object.keys(PLAN_LIMITS) as Plan[]) {
    const product = await findOrCreateProduct(plan);
    const price = await stripe.prices.create({
      product: product.id,
      currency: "cad",
      unit_amount: PLAN_LIMITS[plan].priceMonthly * 100,
      recurring: { interval: "month" },
      metadata: { ranknorth_plan: plan },
    });
    results[ENV_KEYS[plan]] = price.id;
    console.info(
      `✓ ${PLAN_NAMES[plan]}: ${PLAN_LIMITS[plan].priceMonthly} CAD/mo → ${price.id}`,
    );
  }

  console.info("\nAdd these to your .env:");
  for (const [key, value] of Object.entries(results)) {
    console.info(`${key}=${value}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
