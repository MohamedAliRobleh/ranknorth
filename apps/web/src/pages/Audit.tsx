import { useTranslation } from "react-i18next";
import { Play } from "lucide-react";
import { useActiveProject } from "@/hooks/useActiveProject";
import {
  useAudits,
  useRunAudit,
  type AuditReport,
  type Recommendation,
} from "@/hooks/useResources";
import {
  Button,
  Badge,
  Card,
  EmptyState,
  PageHeader,
  Spinner,
} from "@/components/ui/primitives";
import { ProjectsEmpty } from "@/components/projects/ProjectsEmpty";

export function Audit() {
  const { t } = useTranslation();
  const { activeProjectId, projects, isLoading } = useActiveProject();
  const { data: reports, isLoading: auditLoading } = useAudits(activeProjectId);
  const run = useRunAudit(activeProjectId);

  if (isLoading) return <Spinner label={t("common.loading")} />;
  if (projects.length === 0) return <ProjectsEmpty />;

  const latest = reports?.[0];
  const isRunning = latest?.status === "PENDING" || latest?.status === "RUNNING";

  return (
    <div>
      <PageHeader title={t("audit.title")}>
        <Button onClick={() => run.mutate()} disabled={run.isPending || isRunning}>
          <Play size={16} /> {isRunning ? t("audit.running") : t("audit.run")}
        </Button>
      </PageHeader>

      {auditLoading ? (
        <Spinner label={t("common.loading")} />
      ) : !latest ? (
        <EmptyState>{t("audit.empty")}</EmptyState>
      ) : (
        <AuditDetail report={latest} />
      )}
    </div>
  );
}

function AuditDetail({ report }: { report: AuditReport }) {
  const { t } = useTranslation();
  const running = report.status === "PENDING" || report.status === "RUNNING";

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label={t("audit.score")} value={`${report.seoScore}/100`} />
        <Stat label={t("audit.pagesCrawled")} value={`${report.crawledPages}`} />
        <Stat
          label={t("audit.critical")}
          value={`${report.issuesCritical}`}
          tone="danger"
        />
        <Stat
          label={t("audit.warning")}
          value={`${report.issuesWarning}`}
          tone="warning"
        />
      </div>

      {running && <Spinner label={t("audit.running")} />}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-sm font-medium text-text-2">{t("audit.issues")}</h2>
          {report.issues.length === 0 ? (
            <p className="text-sm text-text-2">{t("common.noData")}</p>
          ) : (
            <ul className="space-y-2">
              {report.issues.slice(0, 30).map((issue, i) => (
                <li key={i} className="flex items-start gap-3 text-sm">
                  <Badge
                    tone={
                      issue.severity === "critical"
                        ? "danger"
                        : issue.severity === "warning"
                          ? "warning"
                          : "neutral"
                    }
                  >
                    {t(`audit.${issue.severity}`)}
                  </Badge>
                  <div className="min-w-0">
                    <p className="text-text-1">{issue.message}</p>
                    <p className="truncate font-mono text-xs text-text-2">{issue.url}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-4 text-sm font-medium text-text-2">
            {t("audit.recommendations")}
          </h2>
          {report.recommendations.length === 0 ? (
            <p className="text-sm text-text-2">{t("audit.noRecommendations")}</p>
          ) : (
            <ul className="space-y-4">
              {report.recommendations.map((rec, i) => (
                <RecommendationItem key={i} rec={rec} />
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function RecommendationItem({ rec }: { rec: Recommendation }) {
  const { t } = useTranslation();
  const tone =
    rec.priority === "HIGH"
      ? "danger"
      : rec.priority === "MEDIUM"
        ? "warning"
        : "neutral";
  return (
    <li className="border-l-2 border-border pl-3">
      <div className="flex items-center gap-2">
        <Badge tone={tone}>{rec.priority}</Badge>
        <span className="font-medium text-text-1">{rec.title}</span>
      </div>
      <p className="mt-1 text-sm text-text-2">{rec.description}</p>
      <p className="mt-1 text-xs text-text-2">
        <span className="text-text-1">{t("audit.impact")}:</span> {rec.impact}
      </p>
    </li>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "danger" | "warning";
}) {
  const color =
    tone === "danger" ? "text-danger" : tone === "warning" ? "text-warning" : "";
  return (
    <Card>
      <p className="text-sm text-text-2">{label}</p>
      <p className={`mt-2 font-mono text-2xl ${color}`}>{value}</p>
    </Card>
  );
}
