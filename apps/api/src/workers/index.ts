// Worker process entrypoint. Runs as a separate Railway service
// (`pnpm --filter @ranknorth/api worker`). Each worker retries 3× with
// exponential backoff via the queue defaults.

import { createCrawlWorker } from "./crawlWorker.js";
import { createRankWorker } from "./rankWorker.js";
import { createAiWorker } from "./aiWorker.js";
import { startScheduler } from "./scheduler.js";

const workers = [
  createCrawlWorker(),
  createRankWorker(),
  createAiWorker(),
];

const scheduler = startScheduler();

console.info(`👷 RankNorth workers started: ${workers.length} active + daily scheduler`);

async function shutdown(signal: string) {
  console.info(`Received ${signal}, closing workers…`);
  clearInterval(scheduler);
  await Promise.all(workers.map((w) => w.close()));
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
