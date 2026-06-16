// Daily rank-tracking scheduler. Enqueues a SERP check for every project once
// per day. Runs inside the worker process. A Redis day-key guards against
// duplicate runs across multiple worker instances. Owner: Sophie Chen.
//
// For stricter delivery guarantees, replace with a Railway cron that hits an
// internal enqueue endpoint — this in-process scheduler is the zero-infra default.

import { prisma } from "../lib/prisma.js";
import { redisConnection } from "../lib/redis.js";
import { rankQueue } from "../lib/queue.js";

const CHECK_INTERVAL_MS = 60 * 60 * 1000; // wake hourly, act once per day

async function runDailyRankChecks(): Promise<void> {
  const dayKey = `scheduler:rank:${new Date().toISOString().slice(0, 10)}`;

  // SET NX — only the first worker to claim today's key runs the sweep.
  const claimed = await redisConnection.set(dayKey, "1", "EX", 25 * 60 * 60, "NX");
  if (claimed !== "OK") return;

  const projects = await prisma.project.findMany({
    select: { id: true, organizationId: true, keywords: { select: { id: true } } },
  });

  let enqueued = 0;
  for (const project of projects) {
    if (project.keywords.length === 0) continue;
    await rankQueue.add("rank", {
      organizationId: project.organizationId,
      projectId: project.id,
      keywordIds: project.keywords.map((k) => k.id),
    });
    enqueued++;
  }
  console.info(`📅 Daily rank sweep enqueued ${enqueued} project job(s)`);
}

export function startScheduler() {
  const tick = () =>
    runDailyRankChecks().catch((err) =>
      console.error("Scheduler error:", err instanceof Error ? err.message : err),
    );
  void tick();
  return setInterval(tick, CHECK_INTERVAL_MS);
}
