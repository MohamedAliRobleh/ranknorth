// Project (SEO site) CRUD. Every query is scoped by the tenant's organizationId.
import { Hono } from "hono";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { enforceLimit } from "../middleware/planGuard.js";
import type { AppEnv } from "../types.js";

export const projectsRoute = new Hono<AppEnv>();

const createSchema = z.object({
  name: z.string().min(1).max(120),
  domain: z
    .string()
    .min(3)
    .transform((d) =>
      d
        .replace(/^https?:\/\//, "")
        .replace(/\/+$/, "")
        .toLowerCase(),
    ),
  language: z.enum(["FR", "EN"]).default("FR"),
});

projectsRoute.get("/", async (c) => {
  const org = c.get("org");
  const projects = await prisma.project.findMany({
    where: { organizationId: org.id },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { keywords: true, auditReports: true } } },
  });
  return c.json({ projects });
});

projectsRoute.post("/", enforceLimit("project"), async (c) => {
  const org = c.get("org");
  const parsed = createSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid body", issues: parsed.error.flatten() }, 400);
  }

  const project = await prisma.project.create({
    data: { ...parsed.data, organizationId: org.id },
  });
  return c.json({ project }, 201);
});

projectsRoute.get("/:id", async (c) => {
  const org = c.get("org");
  const project = await prisma.project.findFirst({
    where: { id: c.req.param("id"), organizationId: org.id },
    include: { _count: { select: { keywords: true, auditReports: true } } },
  });
  if (!project) return c.json({ error: "Not found" }, 404);
  return c.json({ project });
});

projectsRoute.delete("/:id", async (c) => {
  const org = c.get("org");
  const result = await prisma.project.deleteMany({
    where: { id: c.req.param("id"), organizationId: org.id },
  });
  if (result.count === 0) return c.json({ error: "Not found" }, 404);
  return c.body(null, 204);
});
