// Audit reports — trigger a crawl (enqueues the crawl worker) and read results.
import { Hono } from "hono";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { crawlQueue } from "../lib/queue.js";
import { requireActiveSubscription } from "../middleware/planGuard.js";
import { PLAN_LIMITS } from "../config/plans.js";
import { generateAuditPdf } from "../services/pdf.js";
import type { AppEnv } from "../types.js";

export const auditsRoute = new Hono<AppEnv>();

const triggerSchema = z.object({ projectId: z.string().min(1) });

auditsRoute.get("/", async (c) => {
  const org = c.get("org");
  const projectId = c.req.query("projectId");
  const reports = await prisma.auditReport.findMany({
    where: { organizationId: org.id, ...(projectId ? { projectId } : {}) },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return c.json({ reports });
});

auditsRoute.get("/:id", async (c) => {
  const org = c.get("org");
  const report = await prisma.auditReport.findFirst({
    where: { id: c.req.param("id"), organizationId: org.id },
  });
  if (!report) return c.json({ error: "Not found" }, 404);
  return c.json({ report });
});

// PDF export — gated on the plan's pdfReports flag; white-label for AGENCY.
auditsRoute.get("/:id/pdf", async (c) => {
  const org = c.get("org");
  const limits = PLAN_LIMITS[org.plan];
  if (!limits.pdfReports) {
    return c.json(
      { error: "PDF reports are not available on your plan", code: "PLAN_FEATURE" },
      403,
    );
  }

  const report = await prisma.auditReport.findFirst({
    where: { id: c.req.param("id"), organizationId: org.id },
    include: { project: true },
  });
  if (!report) return c.json({ error: "Not found" }, 404);

  const pdf = await generateAuditPdf(report, report.project, limits.whiteLabel);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="audit-${report.id}.pdf"`,
    },
  });
});

auditsRoute.post("/", requireActiveSubscription, async (c) => {
  const org = c.get("org");
  const parsed = triggerSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid body", issues: parsed.error.flatten() }, 400);
  }

  const project = await prisma.project.findFirst({
    where: { id: parsed.data.projectId, organizationId: org.id },
  });
  if (!project) return c.json({ error: "Project not found" }, 404);

  const report = await prisma.auditReport.create({
    data: {
      projectId: project.id,
      organizationId: org.id,
      seoScore: 0,
      issues: [],
      recommendations: [],
      status: "PENDING",
    },
  });

  await crawlQueue.add("crawl", {
    organizationId: org.id,
    projectId: project.id,
    auditReportId: report.id,
    domain: project.domain,
    language: project.language,
  });

  return c.json({ report }, 202);
});
