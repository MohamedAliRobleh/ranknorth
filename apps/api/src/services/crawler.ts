// Playwright on-page audit engine. Owner: Sophie Chen.
//
// BFS-crawls a site (same host only) up to `maxPages`, runs a battery of
// technical SEO checks per page, then aggregates them into a weighted score
// and a categorized issue list. Recommendations are produced later by the AI
// worker (Phase 4) — this engine only reports raw, factual issues.

import { chromium, type Browser } from "playwright";

export type IssueSeverity = "critical" | "warning" | "info";

export type AuditIssue = {
  type: string;
  severity: IssueSeverity;
  message: string;
  url: string;
};

export type CrawlResult = {
  seoScore: number;
  issuesCritical: number;
  issuesWarning: number;
  issuesInfo: number;
  issues: AuditIssue[];
  crawledPages: number;
};

const SEVERITY_WEIGHT: Record<IssueSeverity, number> = {
  critical: 8,
  warning: 3,
  info: 1,
};

type PageSignals = {
  url: string;
  status: number;
  title: string | null;
  metaDescription: string | null;
  h1Count: number;
  imagesMissingAlt: number;
  hasCanonical: boolean;
  hasViewport: boolean;
  wordCount: number;
  links: string[];
};

function normalizeStartUrl(domain: string): string {
  if (/^https?:\/\//.test(domain)) return domain;
  return `https://${domain.replace(/\/+$/, "")}`;
}

export async function crawlSite(
  domain: string,
  options: { maxPages?: number; timeoutMs?: number } = {},
): Promise<CrawlResult> {
  const maxPages = options.maxPages ?? 25;
  const timeoutMs = options.timeoutMs ?? 20_000;
  const start = normalizeStartUrl(domain);
  const host = new URL(start).host;

  const browser: Browser = await chromium.launch({
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });

  const issues: AuditIssue[] = [];
  const visited = new Set<string>();
  const queue: string[] = [start];

  try {
    const context = await browser.newContext({
      userAgent: "RankNorthBot/1.0 (+https://ranknorth.ca/bot)",
    });

    while (queue.length > 0 && visited.size < maxPages) {
      const url = queue.shift()!;
      if (visited.has(url)) continue;
      visited.add(url);

      const signals = await inspectPage(context, url, timeoutMs);
      if (!signals) {
        issues.push({
          type: "unreachable",
          severity: "critical",
          message: "Page could not be loaded",
          url,
        });
        continue;
      }

      issues.push(...evaluatePage(signals));

      for (const link of signals.links) {
        try {
          const u = new URL(link, url);
          u.hash = "";
          if (u.host === host && !visited.has(u.href) && !queue.includes(u.href)) {
            queue.push(u.href);
          }
        } catch {
          /* ignore malformed links */
        }
      }
    }

    await context.close();
  } finally {
    await browser.close();
  }

  return aggregate(issues, visited.size);
}

async function inspectPage(
  context: Awaited<ReturnType<Browser["newContext"]>>,
  url: string,
  timeoutMs: number,
): Promise<PageSignals | null> {
  const page = await context.newPage();
  try {
    const response = await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: timeoutMs,
    });
    const status = response?.status() ?? 0;

    const data = await page.evaluate(() => {
      const text = document.body?.innerText ?? "";
      return {
        title: document.title || null,
        metaDescription:
          document
            .querySelector('meta[name="description"]')
            ?.getAttribute("content") ?? null,
        h1Count: document.querySelectorAll("h1").length,
        imagesMissingAlt: Array.from(document.querySelectorAll("img")).filter(
          (img) => !img.getAttribute("alt"),
        ).length,
        hasCanonical: !!document.querySelector('link[rel="canonical"]'),
        hasViewport: !!document.querySelector('meta[name="viewport"]'),
        wordCount: text.split(/\s+/).filter(Boolean).length,
        links: Array.from(document.querySelectorAll("a[href]"))
          .map((a) => a.getAttribute("href") ?? "")
          .filter(Boolean),
      };
    });

    return { url, status, ...data };
  } catch {
    return null;
  } finally {
    await page.close();
  }
}

function evaluatePage(s: PageSignals): AuditIssue[] {
  const found: AuditIssue[] = [];
  const add = (type: string, severity: IssueSeverity, message: string) =>
    found.push({ type, severity, message, url: s.url });

  if (s.status >= 400 || s.status === 0) {
    add("http_error", "critical", `Page returned HTTP ${s.status}`);
  }
  if (!s.url.startsWith("https://")) {
    add("no_https", "critical", "Page is not served over HTTPS");
  }
  if (!s.title) {
    add("missing_title", "critical", "Missing <title> tag");
  } else if (s.title.length < 10 || s.title.length > 60) {
    add("title_length", "warning", `Title length is ${s.title.length} (ideal 10–60)`);
  }
  if (!s.metaDescription) {
    add("missing_meta_description", "warning", "Missing meta description");
  } else if (s.metaDescription.length > 160) {
    add(
      "meta_description_length",
      "info",
      `Meta description is ${s.metaDescription.length} chars (ideal ≤ 160)`,
    );
  }
  if (s.h1Count === 0) {
    add("missing_h1", "critical", "Page has no H1 heading");
  } else if (s.h1Count > 1) {
    add("multiple_h1", "warning", `Page has ${s.h1Count} H1 headings (ideal 1)`);
  }
  if (s.imagesMissingAlt > 0) {
    add(
      "images_missing_alt",
      "warning",
      `${s.imagesMissingAlt} image(s) missing alt text`,
    );
  }
  if (!s.hasCanonical) {
    add("missing_canonical", "info", "No canonical link element");
  }
  if (!s.hasViewport) {
    add("missing_viewport", "warning", "Missing responsive viewport meta tag");
  }
  if (s.wordCount < 300) {
    add("thin_content", "info", `Low word count (${s.wordCount} words)`);
  }
  return found;
}

function aggregate(issues: AuditIssue[], crawledPages: number): CrawlResult {
  const critical = issues.filter((i) => i.severity === "critical").length;
  const warning = issues.filter((i) => i.severity === "warning").length;
  const info = issues.filter((i) => i.severity === "info").length;

  // Penalty normalized by pages crawled so larger sites aren't unfairly scored.
  const penalty =
    crawledPages > 0
      ? (critical * SEVERITY_WEIGHT.critical +
          warning * SEVERITY_WEIGHT.warning +
          info * SEVERITY_WEIGHT.info) /
        crawledPages
      : 100;

  const seoScore = Math.max(0, Math.min(100, Math.round(100 - penalty)));

  return {
    seoScore,
    issuesCritical: critical,
    issuesWarning: warning,
    issuesInfo: info,
    issues,
    crawledPages,
  };
}
