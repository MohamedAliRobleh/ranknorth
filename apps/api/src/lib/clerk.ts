// Clerk backend client, configured once from the validated env.
import { createClerkClient } from "@clerk/backend";
import { env } from "./env.js";

export const clerkClient = createClerkClient({
  secretKey: env.CLERK_SECRET_KEY,
});
