// AI engine routes — keyword clustering and recommendation (re)generation.
// All tenant-scoped and gated on an active subscription.

import { Hono } from "hono";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { aiQueue } from "../lib/queue.js";
import { clusterKeywords } from "../services/claude.js";
import { requireActiveSubscription } from "../middleware/planGuard.js";
import type { AppEnv } from "../types.js";

export const aiRoute = new Hono<AppEnv>();

const projectSchema = z.object({ projectId: z.string().min(1) });

// Cluster a project's keywords by intent and persist cluster/intent on each.
aiRoute.post("/cluster", requireActiveSubscription, async (c) => {
  const org = c.get("org");
  const parsed = projectSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid body", issues: parsed.error.flatten() }, 400);
  }

  const project = await prisma.project.findFirst({
    where: { id: parsed.data.projectId, organizationId: org.id },
  });
  if (!project) return c.json({ error: "Project not found" }, 404);

  const keywords = await prisma.keyword.findMany({
    where: { organizationId: org.id, projectId: project.id },
    select: { id: true, term: true },
  });
  if (keywords.length === 0) return c.json({ error: "No keywords to cluster" }, 400);

  const clusters = await clusterKeywords(
    keywords.map((k) => k.term),
    project.language,
  );

  // Persist cluster + intent back onto each keyword (tenant-scoped updates).
  const termToId = new Map(keywords.map((k) => [k.term.toLowerCase(), k.id]));
  await prisma.$transaction(
    clusters.flatMap((cl) =>
      cl.terms
        .map((t) => termToId.get(t.toLowerCase()))
        .filter((id): id is string => !!id)
        .map((id) =>
          prisma.keyword.update({
            where: { id },
            data: { cluster: cl.cluster, intent: cl.intent },
          }),
        ),
    ),
  );

  return c.json({ clusters });
});

// Re-run recommendation generation for an existing audit report.
aiRoute.post("/audits/:id/recommend", requireActiveSubscription, async (c) => {
  const org = c.get("org");
  const report = await prisma.auditReport.findFirst({
    where: { id: c.req.param("id"), organizationId: org.id },
    include: { project: { select: { language: true } } },
  });
  if (!report) return c.json({ error: "Audit report not found" }, 404);

  await aiQueue.add("recommend", {
    organizationId: org.id,
    projectId: report.projectId,
    auditReportId: report.id,
    language: report.project.language,
  });

  return c.json({ queued: true }, 202);
});
