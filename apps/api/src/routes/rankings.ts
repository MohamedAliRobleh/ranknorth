// Rankings — read SERP position history and trigger an on-demand rank check.
import { Hono } from "hono";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { rankQueue } from "../lib/queue.js";
import { requireActiveSubscription } from "../middleware/planGuard.js";
import type { AppEnv } from "../types.js";

export const rankingsRoute = new Hono<AppEnv>();

const triggerSchema = z.object({
  projectId: z.string().min(1),
  keywordIds: z.array(z.string()).optional(),
});

rankingsRoute.get("/", async (c) => {
  const org = c.get("org");
  const projectId = c.req.query("projectId");
  const keywordId = c.req.query("keywordId");

  const rankings = await prisma.ranking.findMany({
    where: {
      organizationId: org.id,
      ...(projectId ? { projectId } : {}),
      ...(keywordId ? { keywordId } : {}),
    },
    orderBy: { checkedAt: "desc" },
    take: 500,
    include: { keyword: { select: { term: true } } },
  });
  return c.json({ rankings });
});

rankingsRoute.post("/check", requireActiveSubscription, async (c) => {
  const org = c.get("org");
  const parsed = triggerSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid body", issues: parsed.error.flatten() }, 400);
  }

  const project = await prisma.project.findFirst({
    where: { id: parsed.data.projectId, organizationId: org.id },
  });
  if (!project) return c.json({ error: "Project not found" }, 404);

  // Default to all keywords for the project if none specified.
  const keywords = await prisma.keyword.findMany({
    where: {
      organizationId: org.id,
      projectId: project.id,
      ...(parsed.data.keywordIds ? { id: { in: parsed.data.keywordIds } } : {}),
    },
    select: { id: true },
  });
  if (keywords.length === 0) {
    return c.json({ error: "No keywords to check" }, 400);
  }

  await rankQueue.add("rank", {
    organizationId: org.id,
    projectId: project.id,
    keywordIds: keywords.map((k) => k.id),
  });

  return c.json({ queued: keywords.length }, 202);
});
