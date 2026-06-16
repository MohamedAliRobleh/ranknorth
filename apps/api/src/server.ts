// RankNorth API — server entrypoint. Binds the Hono app to a port.

import { serve } from "@hono/node-server";
import { env } from "./lib/env.js";
import { app } from "./app.js";

serve({ fetch: app.fetch, port: env.API_PORT }, (info) => {
  console.info(`🚀 RankNorth API listening on http://localhost:${info.port}`);
});

export { app };
