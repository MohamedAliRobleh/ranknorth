// Shared ioredis connection used by BullMQ queues and workers.
// BullMQ requires `maxRetriesPerRequest: null` on its connection.

import { Redis } from "ioredis";
import { env } from "./env.js";

export const redisConnection = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

redisConnection.on("error", (err) => {
  console.error("Redis connection error:", err.message);
});
