// AI worker — generates prioritized recommendations for a completed audit and
// writes them back to the report. Triggered by the crawl worker. Owner: Marcus.

import { Worker, type Job } from "bullmq";
import { redisConnection } from "../lib/redis.js";
import { QUEUE_NAMES, type AiJob } from "../lib/queue.js";
import { prisma } from "../lib/prisma.js";
import { generateRecommendations } from "../services/claude.js";
import type { AuditIssue } from "../services/crawler.js";

export function createAiWorker() {
  const worker = new Worker<AiJob>(
    QUEUE_NAMES.ai,
    async (job: Job<AiJob>) => {
      const { organizationId, auditReportId, language } = job.data;

      const report = await prisma.auditReport.findFirst({
        where: { id: auditReportId, organizationId },
        include: { project: { select: { name: true, domain: true } } },
      });
      if (!report) throw new Error("Audit report not found for this organization");

      const issues = (report.issues as unknown as AuditIssue[]) ?? [];

      const recommendations = await generateRecommendations({
        projectName: report.project.name,
        domain: report.project.domain,
        language,
        seoScore: report.seoScore,
        issues,
      });

      await prisma.auditReport.update({
        where: { id: auditReportId },
        data: { recommendations: recommendations as object },
      });

      return { count: recommendations.length };
    },
    { connection: redisConnection, concurrency: 2 },
  );

  worker.on("failed", (job, err) => {
    console.error(`ai job ${job?.id} failed:`, err.message);
  });

  return worker;
}
