import { useTranslation } from "react-i18next";
import { FileDown } from "lucide-react";
import { useActiveProject } from "@/hooks/useActiveProject";
import { useAudits, type AuditReport } from "@/hooks/useResources";
import { Button, Badge, EmptyState, PageHeader, Spinner } from "@/components/ui/primitives";
import { ProjectsEmpty } from "@/components/projects/ProjectsEmpty";

export function Reports() {
  const { t, i18n } = useTranslation();
  const { activeProjectId, projects, isLoading } = useActiveProject();
  const { data: reports, isLoading: loading } = useAudits(activeProjectId);

  if (isLoading) return <Spinner label={t("common.loading")} />;
  if (projects.length === 0) return <ProjectsEmpty />;

  const completed = (reports ?? []).filter((r) => r.status === "COMPLETED");

  return (
    <div>
      <PageHeader title={t("reports.title")} />
      {loading ? (
        <Spinner label={t("common.loading")} />
      ) : completed.length === 0 ? (
        <EmptyState>{t("reports.empty")}</EmptyState>
      ) : (
        <div className="glass overflow-hidden rounded-xl">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-text-2">
              <tr>
                <th className="px-4 py-3 font-medium">{t("reports.date")}</th>
                <th className="px-4 py-3 font-medium">{t("reports.score")}</th>
                <th className="px-4 py-3 font-medium">{t("reports.issues")}</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {completed.map((r) => (
                <tr key={r.id} className="border-b border-border/50 last:border-0">
                  <td className="px-4 py-3 text-text-1">
                    {new Date(r.createdAt).toLocaleDateString(i18n.language)}
                  </td>
                  <td className="px-4 py-3 font-mono">{r.seoScore}/100</td>
                  <td className="px-4 py-3">
                    <span className="flex gap-2">
                      <Badge tone="danger">{r.issuesCritical}</Badge>
                      <Badge tone="warning">{r.issuesWarning}</Badge>
                      <Badge tone="neutral">{r.issuesInfo}</Badge>
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="ghost" onClick={() => exportReport(r)}>
                      <FileDown size={16} /> {t("reports.export")}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// Browser-print export. Server-side Puppeteer PDF (white-label) lands in Phase 7.
function exportReport(report: AuditReport) {
  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(`
    <html><head><title>RankNorth — Report ${report.id}</title>
    <style>body{font-family:Inter,system-ui,sans-serif;padding:40px;color:#111}
    h1{color:#3B82F6} .score{font-size:48px;font-weight:700}</style></head>
    <body>
      <h1>RankNorth</h1>
      <p>${new Date(report.createdAt).toLocaleString()}</p>
      <p class="score">${report.seoScore}/100</p>
      <p>Critical: ${report.issuesCritical} · Warnings: ${report.issuesWarning} · Info: ${report.issuesInfo}</p>
      <p>Pages crawled: ${report.crawledPages}</p>
    </body></html>`);
  win.document.close();
  win.print();
}
