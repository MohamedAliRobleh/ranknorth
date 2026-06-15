// Shared Hono context typing. Middleware populates these variables in order:
//   auth      -> requireAuth      (Clerk session)
//   org       -> requireTenant    (resolved internal Organization)
import type { Organization } from "@ranknorth/db";

export type AuthContext = {
  userId: string;
  clerkOrgId: string;
  orgRole: string | null;
};

export type AppVariables = {
  auth: AuthContext;
  org: Organization;
};

export type AppEnv = { Variables: AppVariables };
