// Development seed: a demo organization with one project and a few keywords.
// Run with `pnpm --filter @ranknorth/db seed`.

import { prisma, Plan, SubscriptionStatus, Language } from "./index.js";

async function main() {
  const org = await prisma.organization.upsert({
    where: { slug: "demo" },
    update: {},
    create: {
      clerkOrgId: "org_demo_seed",
      name: "Demo Agency",
      slug: "demo",
      plan: Plan.PRO,
      subscriptionStatus: SubscriptionStatus.TRIALING,
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
  });

  const project = await prisma.project.upsert({
    where: { id: "seed-project" },
    update: {},
    create: {
      id: "seed-project",
      organizationId: org.id,
      name: "Demo Site",
      domain: "example.ca",
      language: Language.FR,
    },
  });

  const terms = [
    { term: "avocat montréal", searchVolume: 2400, difficulty: 42 },
    { term: "comptable québec", searchVolume: 1300, difficulty: 38 },
    { term: "clinique dentaire laval", searchVolume: 880, difficulty: 31 },
  ];

  for (const t of terms) {
    await prisma.keyword.create({
      data: { ...t, projectId: project.id, organizationId: org.id },
    });
  }

  console.info(`Seeded org=${org.slug} project=${project.name} keywords=${terms.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
