// Crawl worker — runs the Playwright audit, persists the report (tenant-scoped),
// then enqueues an AI job to generate recommendations (Phase 4). Owner: Sophie.

import { Worker, type Job } from "bullmq";
import { redisConnection } from "../lib/redis.js";
import { QUEUE_NAMES, aiQueue, type CrawlJob } from "../lib/queue.js";
import { prisma } from "../lib/prisma.js";
import { crawlSite } from "../services/crawler.js";

export function createCrawlWorker() {
  const worker = new Worker<CrawlJob>(
    QUEUE_NAMES.crawl,
    async (job: Job<CrawlJob>) => {
      const { organizationId, projectId, auditReportId, domain, language } = job.data;

      await prisma.auditReport.update({
        where: { id: auditReportId },
        data: { status: "RUNNING" },
      });

      const result = await crawlSite(domain);

      await prisma.auditReport.update({
        where: { id: auditReportId },
        data: {
          seoScore: result.seoScore,
          issuesCritical: result.issuesCritical,
          issuesWarning: result.issuesWarning,
          issuesInfo: result.issuesInfo,
          issues: result.issues,
          crawledPages: result.crawledPages,
          status: "COMPLETED",
        },
      });

      // Hand off to the AI engine for prioritized recommendations.
      await aiQueue.add("recommend", {
        organizationId,
        projectId,
        auditReportId,
        language,
      });

      return { seoScore: result.seoScore, crawledPages: result.crawledPages };
    },
    { connection: redisConnection, concurrency: 2 },
  );

  worker.on("failed", async (job, err) => {
    console.error(`crawl job ${job?.id} failed:`, err.message);
    // Only mark FAILED once retries are exhausted.
    if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
      await prisma.auditReport
        .update({
          where: { id: job.data.auditReportId },
          data: { status: "FAILED" },
        })
        .catch(() => undefined);
    }
  });

  return worker;
}
