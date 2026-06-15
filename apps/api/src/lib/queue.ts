// BullMQ queue definitions. Every worker job carries `organizationId` so that
// tenant isolation is preserved through the async pipeline.
//
// Rule (team-wide): each worker retries up to 3 times with exponential backoff.

import { Queue, type JobsOptions } from "bullmq";
import { redisConnection } from "./redis.js";

export const QUEUE_NAMES = {
  crawl: "crawl",
  rank: "rank",
  ai: "ai",
} as const;

export type CrawlJob = {
  organizationId: string;
  projectId: string;
  auditReportId: string;
  domain: string;
  language: "FR" | "EN";
};

export type RankJob = {
  organizationId: string;
  projectId: string;
  keywordIds: string[];
};

export type AiJob = {
  organizationId: string;
  projectId: string;
  auditReportId: string;
  language: "FR" | "EN";
};

export const defaultJobOptions: JobsOptions = {
  attempts: 3,
  backoff: { type: "exponential", delay: 5_000 },
  removeOnComplete: { age: 3_600, count: 1_000 },
  removeOnFail: { age: 24 * 3_600 },
};

export const crawlQueue = new Queue<CrawlJob>(QUEUE_NAMES.crawl, {
  connection: redisConnection,
  defaultJobOptions,
});

export const rankQueue = new Queue<RankJob>(QUEUE_NAMES.rank, {
  connection: redisConnection,
  defaultJobOptions,
});

export const aiQueue = new Queue<AiJob>(QUEUE_NAMES.ai, {
  connection: redisConnection,
  defaultJobOptions,
});
