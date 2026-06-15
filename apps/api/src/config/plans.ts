// Per-plan limits. Enforced by the planGuard middleware on every mutating call.
// Single source of truth shared by billing (Phase 5) and the API guards.

import type { Plan } from "@ranknorth/db";

export type PlanLimits = {
  maxProjects: number;
  maxKeywords: number; // total across the organization
  maxUsers: number;
  pdfReports: boolean;
  whiteLabel: boolean;
  priceMonthly: number; // CAD
};

export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  STARTER: {
    maxProjects: 1,
    maxKeywords: 20,
    maxUsers: 1,
    pdfReports: false,
    whiteLabel: false,
    priceMonthly: 49,
  },
  PRO: {
    maxProjects: 5,
    maxKeywords: 100,
    maxUsers: 3,
    pdfReports: true,
    whiteLabel: false,
    priceMonthly: 99,
  },
  AGENCY: {
    maxProjects: 25,
    maxKeywords: 500,
    maxUsers: Number.POSITIVE_INFINITY,
    pdfReports: true,
    whiteLabel: true,
    priceMonthly: 299,
  },
};

export const TRIAL_DAYS = 14;
