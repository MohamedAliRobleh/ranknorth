// React hooks bridging Clerk auth to the API client + React Query.

import { useAuth } from "@clerk/clerk-react";
import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

export type Me = {
  user: { id: string; role: string | null };
  organization: {
    id: string;
    name: string;
    slug: string;
    plan: "STARTER" | "PRO" | "AGENCY";
    subscriptionStatus: string;
    trialEndsAt: string | null;
  };
  limits: {
    maxProjects: number | null;
    maxKeywords: number | null;
    maxUsers: number | null;
    pdfReports: boolean;
    whiteLabel: boolean;
  };
  usage: { projects: number; keywords: number; users: number };
};

/** Returns a `request` function that always carries the current Clerk token. */
export function useApi() {
  const { getToken } = useAuth();

  const request = useCallback(
    async <T,>(path: string, options: RequestInit = {}): Promise<T> => {
      const token = await getToken();
      return apiFetch<T>(path, { ...options, token });
    },
    [getToken],
  );

  return { request };
}

/** Loads the current tenant context (org, plan, limits, usage). */
export function useMe() {
  const { request } = useApi();
  return useQuery({
    queryKey: ["me"],
    queryFn: () => request<Me>("/me"),
  });
}
