import { defineConfig, devices } from "@playwright/test";

// E2E configuration for the RankNorth web app.
//
// REQUIRES `VITE_CLERK_PUBLISHABLE_KEY` to be set in the environment, because
// the app's ClerkProvider throws at boot without it (see src/main.tsx). A free
// Clerk "publishable" dev key (pk_test_...) is enough — no billing required.
//
// Run with:  pnpm --filter @ranknorth/web test:e2e

const PORT = 5173;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",

  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
  },

  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],

  // Boots the Vite dev server before the suite (reuses one if already running).
  webServer: {
    command: "pnpm dev",
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
