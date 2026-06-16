import { test, expect } from "@playwright/test";

// Smoke test: the app boots and an unauthenticated visitor is gated by Clerk.
//
// This is the highest-value test that runs WITHOUT a logged-in user — it proves
// the app mounts, the router works, and the auth gate redirects to sign-in.
// Authenticated journeys (dashboard, audit, etc.) need a Clerk test user and
// Clerk testing tokens; add those once a real Clerk app is wired up.

test("unauthenticated visitor is redirected to sign-in", async ({ page }) => {
  await page.goto("/");

  // App must not crash on boot (ClerkProvider missing-key error, etc.).
  await expect(page.locator("#root")).toBeAttached();

  // SignedOut -> RedirectToSignIn lands the user on the Clerk sign-in flow.
  // Accept either the local /sign-in route or Clerk's hosted sign-in URL.
  await page.waitForURL(/sign-in/, { timeout: 15_000 });
  await expect(page).toHaveURL(/sign-in/);
});

test("sign-in page renders the auth form", async ({ page }) => {
  await page.goto("/sign-in");

  // Clerk renders an email/identifier input on its sign-in card.
  await expect(page.getByRole("textbox").first()).toBeVisible({ timeout: 15_000 });
});
