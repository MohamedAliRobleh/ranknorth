// Typed React Query hooks for the RankNorth API resources.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useApi } from "./useApi";

export type Project = {
  id: string;
  name: string;
  domain: string;
  language: "FR" | "EN";
  _count?: { keywords: number; auditReports: number };
};

export type Ranking = {
  id: string;
  position: number;
  previousPosition: number | null;
  checkedAt: string;
};

export type Keyword = {
  id: string;
  term: string;
  searchVolume: number | null;
  difficulty: number | null;
  intent: string | null;
  cluster: string | null;
  rankings: Ranking[];
};

export type AuditIssue = {
  type: string;
  severity: "critical" | "warning" | "info";
  message: string;
  url: string;
};

export type Recommendation = {
  title: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  category: string;
  description: string;
  impact: string;
};

export type AuditReport = {
  id: string;
  seoScore: number;
  issuesCritical: number;
  issuesWarning: number;
  issuesInfo: number;
  issues: AuditIssue[];
  recommendations: Recommendation[];
  crawledPages: number;
  status: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED";
  createdAt: string;
};

export type PlanInfo = {
  plan: "STARTER" | "PRO" | "AGENCY";
  maxProjects: number;
  maxKeywords: number;
  maxUsers: number | null;
  pdfReports: boolean;
  whiteLabel: boolean;
  priceMonthly: number;
};

export function useProjects() {
  const { request } = useApi();
  return useQuery({
    queryKey: ["projects"],
    queryFn: () => request<{ projects: Project[] }>("/projects").then((r) => r.projects),
  });
}

export function useCreateProject() {
  const { request } = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; domain: string; language: "FR" | "EN" }) =>
      request<{ project: Project }>("/projects", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects"] }),
  });
}

export function useKeywords(projectId: string | null) {
  const { request } = useApi();
  return useQuery({
    queryKey: ["keywords", projectId],
    enabled: !!projectId,
    queryFn: () =>
      request<{ keywords: Keyword[] }>(`/keywords?projectId=${projectId}`).then(
        (r) => r.keywords,
      ),
  });
}

export function useAddKeywords(projectId: string | null) {
  const { request } = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (terms: string[]) =>
      request("/keywords", {
        method: "POST",
        body: JSON.stringify({ projectId, terms }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["keywords", projectId] }),
  });
}

export function useCheckRankings(projectId: string | null) {
  const { request } = useApi();
  return useMutation({
    mutationFn: () =>
      request("/rankings/check", {
        method: "POST",
        body: JSON.stringify({ projectId }),
      }),
  });
}

export function useClusterKeywords(projectId: string | null) {
  const { request } = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      request("/ai/cluster", {
        method: "POST",
        body: JSON.stringify({ projectId }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["keywords", projectId] }),
  });
}

export function useAudits(projectId: string | null) {
  const { request } = useApi();
  return useQuery({
    queryKey: ["audits", projectId],
    enabled: !!projectId,
    refetchInterval: 5000, // poll while crawls run
    queryFn: () =>
      request<{ reports: AuditReport[] }>(`/audits?projectId=${projectId}`).then(
        (r) => r.reports,
      ),
  });
}

export function useRunAudit(projectId: string | null) {
  const { request } = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      request("/audits", { method: "POST", body: JSON.stringify({ projectId }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["audits", projectId] }),
  });
}

export type RankingPoint = {
  id: string;
  position: number;
  checkedAt: string;
  keyword: { term: string };
};

export function useRankings(projectId: string | null) {
  const { request } = useApi();
  return useQuery({
    queryKey: ["rankings", projectId],
    enabled: !!projectId,
    queryFn: () =>
      request<{ rankings: RankingPoint[] }>(`/rankings?projectId=${projectId}`).then(
        (r) => r.rankings,
      ),
  });
}

export function usePlans() {
  const { request } = useApi();
  return useQuery({
    queryKey: ["plans"],
    queryFn: () => request<{ plans: PlanInfo[] }>("/billing/plans").then((r) => r.plans),
  });
}

export function useBillingAction() {
  const { request } = useApi();
  return {
    checkout: (plan: string) =>
      request<{ url: string }>("/billing/checkout", {
        method: "POST",
        body: JSON.stringify({ plan }),
      }),
    portal: () => request<{ url: string }>("/billing/portal", { method: "POST" }),
  };
}

export function useGscStatus() {
  const { request } = useApi();
  return useQuery({
    queryKey: ["gsc-status"],
    queryFn: () => request<{ connected: boolean }>("/integrations/gsc/status"),
  });
}
