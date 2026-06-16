// Server-side audit report PDF. Owner: Lena DevOps / Priya.
//
// Rendered with Playwright's Chromium (already a project dependency and present
// in the Docker base image) rather than adding a second browser via Puppeteer —
// page.pdf() is equivalent. AGENCY plans get a white-label report (no RankNorth
// branding) per the plan's whiteLabel flag.

import { chromium } from "playwright";
import type { AuditReport, Project } from "@ranknorth/db";

type Issue = { type: string; severity: string; message: string; url: string };
type Recommendation = {
  title: string;
  priority: string;
  category: string;
  description: string;
  impact: string;
};

const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
  );

function buildHtml(report: AuditReport, project: Project, whiteLabel: boolean): string {
  const issues = (report.issues as unknown as Issue[]) ?? [];
  const recs = (report.recommendations as unknown as Recommendation[]) ?? [];
  const brand = whiteLabel ? "SEO Report" : "RankNorth";

  const issueRows = issues
    .slice(0, 50)
    .map(
      (i) =>
        `<tr><td class="sev ${i.severity}">${i.severity}</td><td>${escapeHtml(i.message)}</td><td class="url">${escapeHtml(i.url)}</td></tr>`,
    )
    .join("");

  const recItems = recs
    .map(
      (r) =>
        `<div class="rec"><span class="prio ${r.priority}">${r.priority}</span><strong>${escapeHtml(r.title)}</strong><p>${escapeHtml(r.description)}</p><p class="impact">${escapeHtml(r.impact)}</p></div>`,
    )
    .join("");

  return `<!doctype html><html><head><meta charset="utf-8"><style>
    * { font-family: Inter, Arial, sans-serif; }
    body { color: #111; margin: 40px; }
    h1 { color: ${whiteLabel ? "#111" : "#3B82F6"}; margin: 0; }
    .meta { color: #666; font-size: 12px; }
    .score { font-size: 56px; font-weight: 700; margin: 16px 0; }
    .kpis { display: flex; gap: 24px; margin: 16px 0; }
    .kpi { font-size: 13px; }
    .kpi b { display: block; font-size: 22px; }
    h2 { margin-top: 28px; border-bottom: 1px solid #eee; padding-bottom: 6px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    td { padding: 6px; border-bottom: 1px solid #f0f0f0; vertical-align: top; }
    .url { color: #999; }
    .sev { font-weight: 600; text-transform: uppercase; font-size: 9px; }
    .sev.critical { color: #EF4444; } .sev.warning { color: #F59E0B; } .sev.info { color: #888; }
    .rec { margin: 12px 0; padding-left: 12px; border-left: 3px solid #ddd; }
    .prio { font-size: 10px; font-weight: 700; padding: 1px 6px; border-radius: 4px; margin-right: 8px; }
    .prio.HIGH { background:#FEE2E2; color:#B91C1C; } .prio.MEDIUM { background:#FEF3C7; color:#92400E; } .prio.LOW { background:#F1F5F9; color:#475569; }
    .impact { color: #666; font-size: 11px; }
  </style></head><body>
    <h1>${brand}</h1>
    <p class="meta">${escapeHtml(project.name)} · ${escapeHtml(project.domain)} · ${new Date(report.createdAt).toLocaleDateString()}</p>
    <div class="score">${report.seoScore}<span style="font-size:20px;color:#999">/100</span></div>
    <div class="kpis">
      <div class="kpi"><b>${report.crawledPages}</b>pages</div>
      <div class="kpi"><b style="color:#EF4444">${report.issuesCritical}</b>critical</div>
      <div class="kpi"><b style="color:#F59E0B">${report.issuesWarning}</b>warnings</div>
      <div class="kpi"><b>${report.issuesInfo}</b>info</div>
    </div>
    ${recItems ? `<h2>Recommendations</h2>${recItems}` : ""}
    <h2>Issues</h2>
    <table>${issueRows || "<tr><td>No issues found</td></tr>"}</table>
  </body></html>`;
}

export async function generateAuditPdf(
  report: AuditReport,
  project: Project,
  whiteLabel: boolean,
): Promise<Buffer> {
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage();
    await page.setContent(buildHtml(report, project, whiteLabel), {
      waitUntil: "networkidle",
    });
    return await page.pdf({ format: "A4", printBackground: true });
  } finally {
    await browser.close();
  }
}
