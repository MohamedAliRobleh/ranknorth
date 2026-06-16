// Anthropic Claude integration — the AI recommendation engine. Owner: Marcus AI.
//
// Model: configured via ANTHROPIC_MODEL (claude-sonnet-4-6 per product spec).
// Uses adaptive thinking for the reasoning-heavy recommendation pass and
// structured JSON output (output_config.format) so responses parse reliably —
// assistant prefill is intentionally avoided (it 400s on this model family).

import Anthropic from "@anthropic-ai/sdk";
import { env } from "../lib/env.js";
import type { AuditIssue } from "./crawler.js";

const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });

const SYSTEM_PROMPT = `Tu es un expert SEO senior spécialisé dans le marché canadien.
Analyse les données SEO fournies et génère des recommandations concrètes,
priorisées et actionnables. Réponds dans la langue du client (français canadien
ou anglais canadien). Sois précis, direct, et concentre-toi sur l'impact business.`;

export type Recommendation = {
  title: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  category: "TECHNICAL" | "CONTENT" | "ONPAGE" | "PERFORMANCE" | "LINKS";
  description: string;
  impact: string;
};

const RECOMMENDATIONS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    recommendations: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          title: { type: "string" },
          priority: { type: "string", enum: ["HIGH", "MEDIUM", "LOW"] },
          category: {
            type: "string",
            enum: ["TECHNICAL", "CONTENT", "ONPAGE", "PERFORMANCE", "LINKS"],
          },
          description: { type: "string" },
          impact: { type: "string" },
        },
        required: ["title", "priority", "category", "description", "impact"],
      },
    },
  },
  required: ["recommendations"],
} as const;

function extractJson<T>(message: Anthropic.Message): T {
  const text = message.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
  return JSON.parse(text) as T;
}

const languageLabel = (language: "FR" | "EN") =>
  language === "FR" ? "français canadien" : "anglais canadien";

/** Generates prioritized, contextual SEO recommendations from audit issues. */
export async function generateRecommendations(input: {
  projectName: string;
  domain: string;
  language: "FR" | "EN";
  seoScore: number;
  issues: AuditIssue[];
}): Promise<Recommendation[]> {
  // Cap the issue list so the prompt stays bounded on large crawls.
  const issuesSummary = summarizeIssues(input.issues);

  const userContent = `Site: ${input.projectName} (${input.domain})
Langue cible: ${languageLabel(input.language)}
Score SEO global: ${input.seoScore}/100

Problèmes détectés lors de l'audit technique (agrégés):
${issuesSummary}

Génère des recommandations SEO priorisées et actionnables, spécifiques à ce site
et au marché canadien. Réponds entièrement en ${languageLabel(input.language)}.`;

  const message = await client.messages.create({
    model: env.ANTHROPIC_MODEL,
    max_tokens: 8000,
    thinking: { type: "adaptive" },
    system: SYSTEM_PROMPT,
    output_config: { format: { type: "json_schema", schema: RECOMMENDATIONS_SCHEMA } },
    messages: [{ role: "user", content: userContent }],
  });

  return extractJson<{ recommendations: Recommendation[] }>(message).recommendations;
}

export type KeywordCluster = {
  cluster: string;
  intent: "informational" | "commercial" | "transactional" | "navigational";
  terms: string[];
};

const CLUSTERS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    clusters: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          cluster: { type: "string" },
          intent: {
            type: "string",
            enum: ["informational", "commercial", "transactional", "navigational"],
          },
          terms: { type: "array", items: { type: "string" } },
        },
        required: ["cluster", "intent", "terms"],
      },
    },
  },
  required: ["clusters"],
} as const;

/** Groups keywords into intent-based clusters. */
export async function clusterKeywords(
  terms: string[],
  language: "FR" | "EN",
): Promise<KeywordCluster[]> {
  if (terms.length === 0) return [];

  const message = await client.messages.create({
    model: env.ANTHROPIC_MODEL,
    max_tokens: 4000,
    thinking: { type: "adaptive" },
    system: SYSTEM_PROMPT,
    output_config: { format: { type: "json_schema", schema: CLUSTERS_SCHEMA } },
    messages: [
      {
        role: "user",
        content: `Regroupe ces mots-clés en clusters thématiques et identifie l'intention de recherche de chaque cluster. Réponds en ${languageLabel(language)}.

Mots-clés:
${terms.join("\n")}`,
      },
    ],
  });

  return extractJson<{ clusters: KeywordCluster[] }>(message).clusters;
}

// Aggregates issues by type so the prompt summarizes (not enumerates) large crawls.
function summarizeIssues(issues: AuditIssue[]): string {
  const counts = new Map<string, { severity: string; count: number; sample: string }>();
  for (const issue of issues) {
    const existing = counts.get(issue.type);
    if (existing) existing.count++;
    else
      counts.set(issue.type, {
        severity: issue.severity,
        count: 1,
        sample: issue.message,
      });
  }
  return [...counts.entries()]
    .sort((a, b) => severityRank(b[1].severity) - severityRank(a[1].severity))
    .map(([type, v]) => `- [${v.severity}] ${type}: ${v.count} page(s) — ${v.sample}`)
    .join("\n");
}

function severityRank(severity: string): number {
  return severity === "critical" ? 3 : severity === "warning" ? 2 : 1;
}
