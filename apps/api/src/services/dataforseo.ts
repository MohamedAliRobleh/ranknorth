// DataForSEO client — keyword metrics + SERP positions for the Canadian market.
// Owner: Sophie Chen.
//
// All calls use HTTP Basic auth (login:password). Canada = location_code 2124;
// language is "fr" or "en". The client degrades gracefully: if credentials are
// missing it throws a typed error the routes can surface to the user.

import { env } from "../lib/env.js";

const BASE = "https://api.dataforseo.com/v3";
const CANADA_LOCATION_CODE = 2124;

export class DataForSeoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DataForSeoError";
  }
}

export type KeywordMetrics = {
  term: string;
  searchVolume: number | null;
  difficulty: number | null;
};

export type SerpPosition = {
  position: number | null; // null = not found in the fetched depth
  url: string | null;
};

function authHeader(): string {
  if (!env.DATAFORSEO_LOGIN || !env.DATAFORSEO_PASSWORD) {
    throw new DataForSeoError("DataForSEO credentials are not configured");
  }
  const token = Buffer.from(
    `${env.DATAFORSEO_LOGIN}:${env.DATAFORSEO_PASSWORD}`,
  ).toString("base64");
  return `Basic ${token}`;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: {
      Authorization: authHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new DataForSeoError(`DataForSEO HTTP ${res.status}`);
  }

  const json = (await res.json()) as {
    status_code: number;
    status_message: string;
    tasks?: Array<{ status_code: number; result?: unknown }>;
  };

  if (json.status_code !== 20000) {
    throw new DataForSeoError(json.status_message ?? "DataForSEO error");
  }
  return json as T;
}

const langCode = (language: "FR" | "EN") => (language === "FR" ? "fr" : "en");

/** Bulk keyword overview: search volume + difficulty for up to 700 terms. */
export async function getKeywordMetrics(
  terms: string[],
  language: "FR" | "EN",
): Promise<KeywordMetrics[]> {
  if (terms.length === 0) return [];

  type Resp = {
    tasks: Array<{
      result: Array<{
        items: Array<{
          keyword: string;
          keyword_info?: { search_volume: number | null };
          keyword_properties?: { keyword_difficulty: number | null };
        }>;
      }> | null;
    }>;
  };

  const data = await post<Resp>("/dataforseo_labs/google/keyword_overview/live", [
    {
      keywords: terms,
      language_code: langCode(language),
      location_code: CANADA_LOCATION_CODE,
    },
  ]);

  const items = data.tasks[0]?.result?.[0]?.items ?? [];
  const byTerm = new Map(items.map((i) => [i.keyword.toLowerCase(), i]));

  return terms.map((term) => {
    const item = byTerm.get(term.toLowerCase());
    return {
      term,
      searchVolume: item?.keyword_info?.search_volume ?? null,
      difficulty: item?.keyword_properties?.keyword_difficulty ?? null,
    };
  });
}

/** Live Google SERP lookup; returns the target domain's organic position. */
export async function getSerpPosition(
  keyword: string,
  targetDomain: string,
  language: "FR" | "EN",
  depth = 100,
): Promise<SerpPosition> {
  type Resp = {
    tasks: Array<{
      result: Array<{
        items: Array<{
          type: string;
          rank_absolute: number;
          domain?: string;
          url?: string;
        }>;
      }> | null;
    }>;
  };

  const data = await post<Resp>("/serp/google/organic/live/regular", [
    {
      keyword,
      language_code: langCode(language),
      location_code: CANADA_LOCATION_CODE,
      depth,
    },
  ]);

  const items = data.tasks[0]?.result?.[0]?.items ?? [];
  const normalized = normalizeDomain(targetDomain);

  const match = items.find(
    (i) => i.type === "organic" && i.domain && normalizeDomain(i.domain) === normalized,
  );

  return {
    position: match?.rank_absolute ?? null,
    url: match?.url ?? null,
  };
}

function normalizeDomain(input: string): string {
  return input
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "")
    .toLowerCase();
}
