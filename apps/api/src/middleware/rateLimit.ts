// Fixed-window rate limiter backed by Redis. Keyed by organization (post-tenant)
// or client IP otherwise. Fails OPEN — a Redis outage must not block the API.
// Owner: Lena DevOps.

import { createMiddleware } from "hono/factory";
import { redisConnection } from "../lib/redis.js";
import type { AppEnv } from "../types.js";

export function rateLimit(options: { windowSec: number; max: number }) {
  const { windowSec, max } = options;

  return createMiddleware<AppEnv>(async (c, next) => {
    const org = c.get("org");
    const ip =
      c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ??
      c.req.header("x-real-ip") ??
      "anon";
    const id = org?.id ?? ip;
    const key = `ratelimit:${id}:${Math.floor(Date.now() / 1000 / windowSec)}`;

    try {
      const count = await redisConnection.incr(key);
      if (count === 1) await redisConnection.expire(key, windowSec);

      c.header("X-RateLimit-Limit", String(max));
      c.header("X-RateLimit-Remaining", String(Math.max(0, max - count)));

      if (count > max) {
        return c.json({ error: "Too many requests", code: "RATE_LIMITED" }, 429);
      }
    } catch {
      // Redis unavailable — fail open rather than block legitimate traffic.
    }

    await next();
  });
}
