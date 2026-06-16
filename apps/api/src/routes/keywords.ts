// Keyword management. Batch create enriches terms with DataForSEO metrics
// (best-effort — enrichment failure never blocks creation). Tenant-scoped.

import { Hono } from "hono";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { PLAN_LIMITS } from "../config/plans.js";
import { getKeywordMetrics, DataForSeoError } from "../services/dataforseo.js";
import type { AppEnv } from "../types.js";

export const keywordsRoute = new Hono<AppEnv>();

const createSchema = z.object({
  projectId: z.string().min(1),
  terms: z.array(z.string().min(1).max(200)).min(1).max(100),
});

keywordsRoute.get("/", async (c) => {
  const org = c.get("org");
  const projectId = c.req.query("projectId");

  const keywords = await prisma.keyword.findMany({
    where: { organizationId: org.id, ...(projectId ? { projectId } : {}) },
    orderBy: { createdAt: "desc" },
    include: {
      rankings: { orderBy: { checkedAt: "desc" }, take: 1 },
    },
  });
  return c.json({ keywords });
});

keywordsRoute.post("/", async (c) => {
  const org = c.get("org");
  const parsed = createSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid body", issues: parsed.error.flatten() }, 400);
  }
  const { projectId, terms } = parsed.data;

  const project = await prisma.project.findFirst({
    where: { id: projectId, organizationId: org.id },
  });
  if (!project) return c.json({ error: "Project not found" }, 404);

  // Capacity check across the whole organization.
  const existing = await prisma.keyword.count({ where: { organizationId: org.id } });
  const max = PLAN_LIMITS[org.plan].maxKeywords;
  const unique = [...new Set(terms.map((t) => t.trim()).filter(Boolean))];
  if (existing + unique.length > max) {
    return c.json(
      {
        error: "Plan keyword limit would be exceeded",
        code: "PLAN_LIMIT_REACHED",
        limit: max,
        current: existing,
        requested: unique.length,
        plan: org.plan,
      },
      403,
    );
  }

  // Best-effort enrichment.
  let metrics = new Map<
    string,
    { searchVolume: number | null; difficulty: number | null }
  >();
  try {
    const data = await getKeywordMetrics(unique, project.language);
    metrics = new Map(data.map((m) => [m.term.toLowerCase(), m]));
  } catch (err) {
    if (!(err instanceof DataForSeoError)) throw err;
    // Credentials missing or upstream error — create without metrics.
  }

  const created = await prisma.$transaction(
    unique.map((term) =>
      prisma.keyword.create({
        data: {
          term,
          projectId,
          organizationId: org.id,
          searchVolume: metrics.get(term.toLowerCase())?.searchVolume ?? null,
          difficulty: metrics.get(term.toLowerCase())?.difficulty ?? null,
        },
      }),
    ),
  );

  return c.json({ keywords: created, enriched: metrics.size > 0 }, 201);
});

keywordsRoute.delete("/:id", async (c) => {
  const org = c.get("org");
  const result = await prisma.keyword.deleteMany({
    where: { id: c.req.param("id"), organizationId: org.id },
  });
  if (result.count === 0) return c.json({ error: "Not found" }, 404);
  return c.body(null, 204);
});
