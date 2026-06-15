// Rank worker — polls Google SERP positions for a project's keywords and stores
// each result with its previous position for trend tracking. Owner: Sophie.

import { Worker, type Job } from "bullmq";
import { redisConnection } from "../lib/redis.js";
import { QUEUE_NAMES, type RankJob } from "../lib/queue.js";
import { prisma } from "../lib/prisma.js";
import { getSerpPosition } from "../services/dataforseo.js";

export function createRankWorker() {
  const worker = new Worker<RankJob>(
    QUEUE_NAMES.rank,
    async (job: Job<RankJob>) => {
      const { organizationId, projectId, keywordIds } = job.data;

      const project = await prisma.project.findFirst({
        where: { id: projectId, organizationId },
      });
      if (!project) throw new Error("Project not found for this organization");

      const keywords = await prisma.keyword.findMany({
        where: { id: { in: keywordIds }, organizationId, projectId },
      });

      let checked = 0;
      for (const keyword of keywords) {
        const serp = await getSerpPosition(
          keyword.term,
          project.domain,
          project.language,
        );
        if (serp.position === null) continue;

        const last = await prisma.ranking.findFirst({
          where: { keywordId: keyword.id, organizationId },
          orderBy: { checkedAt: "desc" },
        });

        await prisma.ranking.create({
          data: {
            keywordId: keyword.id,
            projectId,
            organizationId,
            position: serp.position,
            previousPosition: last?.position ?? null,
            url: serp.url,
          },
        });
        checked++;
      }

      return { checked };
    },
    { connection: redisConnection, concurrency: 1 },
  );

  worker.on("failed", (job, err) => {
    console.error(`rank job ${job?.id} failed:`, err.message);
  });

  return worker;
}
