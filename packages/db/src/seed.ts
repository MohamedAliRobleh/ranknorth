// Rich demo seed — populates the dashboard with realistic data:
// keywords with metrics + clusters, ~4 weeks of ranking history (for the trend
// chart and top movers), and completed audit reports with issues + AI-style
// recommendations. Bilingual (one FR project, one EN project).
//
// Run:  pnpm --filter @ranknorth/db seed
//
// To see this in the actual dashboard (which is tenant-scoped by Clerk org),
// attach it to YOUR org by passing the Clerk org id — find it in /api/me or the
// Clerk dashboard, then:
//   SEED_CLERK_ORG_ID=org_xxx pnpm --filter @ranknorth/db seed
// Without it, the data is attached to a placeholder org (visible in Prisma Studio).

import { fileURLToPath } from "node:url";
import {
  prisma,
  Plan,
  SubscriptionStatus,
  Language,
  AuditStatus,
  type Prisma,
} from "./index.js";

const CLERK_ORG_ID = process.env.SEED_CLERK_ORG_ID ?? "org_demo_seed";
const DAYS = 28;
const STEP_DAYS = 2; // a ranking point every 2 days

type Issue = { type: string; severity: string; message: string; url: string };

type KeywordSpec = {
  term: string;
  searchVolume: number;
  difficulty: number;
  intent: string;
  cluster: string;
  startPos: number; // position 4 weeks ago
  endPos: number; // current position
};

// ── Project definitions ───────────────────────────────────────

const FR_KEYWORDS: KeywordSpec[] = [
  {
    term: "avocat divorce montréal",
    searchVolume: 2400,
    difficulty: 48,
    intent: "transactional",
    cluster: "Droit familial",
    startPos: 14,
    endPos: 6,
  },
  {
    term: "avocat droit familial laval",
    searchVolume: 880,
    difficulty: 39,
    intent: "transactional",
    cluster: "Droit familial",
    startPos: 22,
    endPos: 11,
  },
  {
    term: "consultation juridique gratuite",
    searchVolume: 1600,
    difficulty: 35,
    intent: "informational",
    cluster: "Services",
    startPos: 9,
    endPos: 12,
  },
  {
    term: "avocat immobilier québec",
    searchVolume: 720,
    difficulty: 42,
    intent: "transactional",
    cluster: "Droit immobilier",
    startPos: 31,
    endPos: 18,
  },
  {
    term: "frais avocat succession",
    searchVolume: 590,
    difficulty: 28,
    intent: "informational",
    cluster: "Succession",
    startPos: 7,
    endPos: 4,
  },
  {
    term: "testament notarié coût",
    searchVolume: 1100,
    difficulty: 31,
    intent: "commercial",
    cluster: "Succession",
    startPos: 19,
    endPos: 25,
  },
  {
    term: "cabinet avocat montréal",
    searchVolume: 3300,
    difficulty: 55,
    intent: "navigational",
    cluster: "Marque",
    startPos: 5,
    endPos: 2,
  },
  {
    term: "avocat litige commercial",
    searchVolume: 480,
    difficulty: 44,
    intent: "transactional",
    cluster: "Droit des affaires",
    startPos: 27,
    endPos: 16,
  },
  {
    term: "médiation familiale prix",
    searchVolume: 640,
    difficulty: 26,
    intent: "commercial",
    cluster: "Droit familial",
    startPos: 12,
    endPos: 8,
  },
  {
    term: "avocat bail commercial",
    searchVolume: 390,
    difficulty: 37,
    intent: "transactional",
    cluster: "Droit immobilier",
    startPos: 41,
    endPos: 33,
  },
];

const EN_KEYWORDS: KeywordSpec[] = [
  {
    term: "emergency dentist toronto",
    searchVolume: 2900,
    difficulty: 52,
    intent: "transactional",
    cluster: "Emergency",
    startPos: 16,
    endPos: 7,
  },
  {
    term: "teeth whitening cost",
    searchVolume: 4100,
    difficulty: 47,
    intent: "commercial",
    cluster: "Cosmetic",
    startPos: 24,
    endPos: 13,
  },
  {
    term: "dental implants ontario",
    searchVolume: 1300,
    difficulty: 58,
    intent: "commercial",
    cluster: "Implants",
    startPos: 33,
    endPos: 21,
  },
  {
    term: "invisalign near me",
    searchVolume: 5400,
    difficulty: 49,
    intent: "transactional",
    cluster: "Orthodontics",
    startPos: 11,
    endPos: 9,
  },
  {
    term: "family dentist toronto",
    searchVolume: 1800,
    difficulty: 41,
    intent: "navigational",
    cluster: "General",
    startPos: 6,
    endPos: 3,
  },
];

// ── Audit content ─────────────────────────────────────────────

const FR_ISSUES: Issue[] = [
  {
    type: "missing_meta_description",
    severity: "warning",
    message: "Meta description absente",
    url: "https://cabinet-tremblay.ca/services",
  },
  {
    type: "title_length",
    severity: "warning",
    message: "Le titre fait 71 caractères (idéal 10–60)",
    url: "https://cabinet-tremblay.ca/equipe",
  },
  {
    type: "images_missing_alt",
    severity: "warning",
    message: "4 image(s) sans texte alternatif",
    url: "https://cabinet-tremblay.ca/",
  },
  {
    type: "missing_canonical",
    severity: "info",
    message: "Aucune balise canonical",
    url: "https://cabinet-tremblay.ca/blogue",
  },
  {
    type: "thin_content",
    severity: "info",
    message: "Contenu mince (182 mots)",
    url: "https://cabinet-tremblay.ca/contact",
  },
  {
    type: "missing_h1",
    severity: "critical",
    message: "La page n'a pas de titre H1",
    url: "https://cabinet-tremblay.ca/honoraires",
  },
];

const FR_RECOMMENDATIONS = [
  {
    title: "Ajouter un H1 sur la page Honoraires",
    priority: "HIGH",
    category: "ONPAGE",
    description:
      "La page /honoraires n'a aucun H1, ce qui nuit à la compréhension du sujet par Google. Ajoutez un H1 clair comme « Honoraires et tarifs d'avocat à Montréal ».",
    impact: "Améliore le ciblage du mot-clé « frais avocat » et la lisibilité.",
  },
  {
    title: "Rédiger des meta descriptions uniques",
    priority: "MEDIUM",
    category: "ONPAGE",
    description:
      "Plusieurs pages clés n'ont pas de meta description. Rédigez-en de 150–160 caractères incluant un appel à l'action et la ville.",
    impact: "Augmente le taux de clic depuis les résultats de recherche.",
  },
  {
    title: "Renforcer le contenu de la page Contact",
    priority: "MEDIUM",
    category: "CONTENT",
    description:
      "La page Contact ne contient que 182 mots. Ajoutez les zones desservies, les heures et une FAQ courte pour le référencement local.",
    impact: "Meilleur positionnement sur les requêtes géolocalisées.",
  },
  {
    title: "Ajouter les attributs alt aux images",
    priority: "LOW",
    category: "TECHNICAL",
    description:
      "Quatre images de la page d'accueil n'ont pas d'attribut alt. Décrivez-les avec des mots-clés pertinents.",
    impact: "Accessibilité et référencement d'images améliorés.",
  },
];

const EN_ISSUES: Issue[] = [
  {
    type: "title_length",
    severity: "warning",
    message: "Title is 64 characters (ideal 10–60)",
    url: "https://mapledental.ca/services",
  },
  {
    type: "missing_meta_description",
    severity: "warning",
    message: "Missing meta description",
    url: "https://mapledental.ca/about",
  },
  {
    type: "images_missing_alt",
    severity: "warning",
    message: "2 image(s) missing alt text",
    url: "https://mapledental.ca/",
  },
  {
    type: "missing_canonical",
    severity: "info",
    message: "No canonical link element",
    url: "https://mapledental.ca/blog",
  },
];

const EN_RECOMMENDATIONS = [
  {
    title: "Build a dedicated emergency dental page",
    priority: "HIGH",
    category: "CONTENT",
    description:
      "Create a focused landing page for « emergency dentist toronto » with same-day booking, hours, and what to expect. This high-intent query deserves its own optimized page.",
    impact: "Captures urgent, high-conversion search traffic.",
  },
  {
    title: "Add structured data for local business",
    priority: "MEDIUM",
    category: "TECHNICAL",
    description:
      "Implement LocalBusiness + Dentist schema with address, hours, and reviews to enhance rich results.",
    impact: "Improves local pack visibility and CTR.",
  },
  {
    title: "Compress and tag homepage images",
    priority: "LOW",
    category: "PERFORMANCE",
    description:
      "Two homepage images lack alt text and are oversized. Compress and add descriptive alt attributes.",
    impact: "Faster load and better image SEO.",
  },
];

// ── Helpers ───────────────────────────────────────────────────

function clamp(n: number, min = 1, max = 100): number {
  return Math.max(min, Math.min(max, n));
}

// Builds a ranking series from startPos → endPos with light noise.
export function buildSeries(spec: KeywordSpec): { position: number; checkedAt: Date }[] {
  const points: { position: number; checkedAt: Date }[] = [];
  const count = Math.floor(DAYS / STEP_DAYS);
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const base = spec.startPos + (spec.endPos - spec.startPos) * t;
    const noise = Math.round((Math.random() - 0.5) * 3);
    const daysAgo = DAYS - i * STEP_DAYS;
    points.push({
      position: clamp(Math.round(base + noise)),
      checkedAt: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000),
    });
  }
  return points;
}

async function seedProject(
  organizationId: string,
  project: { name: string; domain: string; language: Language },
  keywords: KeywordSpec[],
  audit: { score: number; issues: Issue[]; recommendations: object[]; pages: number },
) {
  const created = await prisma.project.create({
    data: { organizationId, ...project },
  });

  for (const spec of keywords) {
    const kw = await prisma.keyword.create({
      data: {
        organizationId,
        projectId: created.id,
        term: spec.term,
        searchVolume: spec.searchVolume,
        difficulty: spec.difficulty,
        intent: spec.intent,
        cluster: spec.cluster,
        targetUrl: `https://${project.domain}/`,
      },
    });

    const series = buildSeries(spec);
    const rows: Prisma.RankingCreateManyInput[] = series.map((p, i) => ({
      keywordId: kw.id,
      projectId: created.id,
      organizationId,
      position: p.position,
      previousPosition: i > 0 ? series[i - 1]!.position : null,
      url: `https://${project.domain}/`,
      checkedAt: p.checkedAt,
    }));
    await prisma.ranking.createMany({ data: rows });
  }

  const counts = { critical: 0, warning: 0, info: 0 };
  for (const issue of audit.issues) {
    if (issue.severity === "critical") counts.critical++;
    else if (issue.severity === "warning") counts.warning++;
    else counts.info++;
  }

  // An older report + the latest completed one (so Reports has history).
  await prisma.auditReport.create({
    data: {
      organizationId,
      projectId: created.id,
      seoScore: audit.score - 9,
      issuesCritical: counts.critical + 1,
      issuesWarning: counts.warning + 2,
      issuesInfo: counts.info,
      issues: audit.issues as Prisma.InputJsonValue,
      recommendations: [] as Prisma.InputJsonValue,
      crawledPages: audit.pages,
      status: AuditStatus.COMPLETED,
      createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000),
    },
  });

  await prisma.auditReport.create({
    data: {
      organizationId,
      projectId: created.id,
      seoScore: audit.score,
      issuesCritical: counts.critical,
      issuesWarning: counts.warning,
      issuesInfo: counts.info,
      issues: audit.issues as Prisma.InputJsonValue,
      recommendations: audit.recommendations as Prisma.InputJsonValue,
      crawledPages: audit.pages,
      status: AuditStatus.COMPLETED,
    },
  });

  return created;
}

// ── Main ──────────────────────────────────────────────────────

async function main() {
  // Clean any previous demo org (cascade clears its children).
  await prisma.organization.deleteMany({ where: { clerkOrgId: CLERK_ORG_ID } });

  const org = await prisma.organization.create({
    data: {
      clerkOrgId: CLERK_ORG_ID,
      name: "RankNorth Démo",
      slug: `demo-${Date.now().toString(36)}`,
      plan: Plan.PRO,
      subscriptionStatus: SubscriptionStatus.TRIALING,
      trialEndsAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
    },
  });

  await seedProject(
    org.id,
    { name: "Cabinet Tremblay", domain: "cabinet-tremblay.ca", language: Language.FR },
    FR_KEYWORDS,
    { score: 78, issues: FR_ISSUES, recommendations: FR_RECOMMENDATIONS, pages: 24 },
  );

  await seedProject(
    org.id,
    { name: "Maple Dental", domain: "mapledental.ca", language: Language.EN },
    EN_KEYWORDS,
    { score: 84, issues: EN_ISSUES, recommendations: EN_RECOMMENDATIONS, pages: 18 },
  );

  const rankings = await prisma.ranking.count({ where: { organizationId: org.id } });
  console.info(
    `✓ Seeded org "${org.name}" (clerkOrgId=${CLERK_ORG_ID})\n` +
      `  2 projects · ${FR_KEYWORDS.length + EN_KEYWORDS.length} keywords · ${rankings} rankings · 4 audit reports`,
  );
  if (CLERK_ORG_ID === "org_demo_seed") {
    console.info(
      "  Tip: pass SEED_CLERK_ORG_ID=<your-clerk-org> to view this in the live dashboard.",
    );
  }
}

// Only run the DB seed when invoked directly (so tests can import buildSeries).
const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  main()
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
