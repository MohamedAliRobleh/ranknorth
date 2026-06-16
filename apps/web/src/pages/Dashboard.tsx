import { useTranslation } from "react-i18next";
import { useMemo } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useActiveProject } from "@/hooks/useActiveProject";
import { useAudits, useKeywords, useRankings } from "@/hooks/useResources";
import { Card, EmptyState, PageHeader, Spinner } from "@/components/ui/primitives";
import { ProjectsEmpty } from "@/components/projects/ProjectsEmpty";

export function Dashboard() {
  const { t } = useTranslation();
  const { activeProjectId, projects, isLoading } = useActiveProject();
  const { data: reports } = useAudits(activeProjectId);
  const { data: keywords } = useKeywords(activeProjectId);
  const { data: rankings } = useRankings(activeProjectId);

  const latest = reports?.find((r) => r.status === "COMPLETED");

  const avgPosition = useMemo(() => {
    const positions = (keywords ?? [])
      .map((k) => k.rankings[0]?.position)
      .filter((p): p is number => typeof p === "number");
    if (positions.length === 0) return null;
    return (
      Math.round((positions.reduce((a, b) => a + b, 0) / positions.length) * 10) / 10
    );
  }, [keywords]);

  // Average position per day from ranking history.
  const trend = useMemo(() => {
    const byDay = new Map<string, { sum: number; n: number }>();
    for (const r of rankings ?? []) {
      const day = r.checkedAt.slice(0, 10);
      const e = byDay.get(day) ?? { sum: 0, n: 0 };
      e.sum += r.position;
      e.n += 1;
      byDay.set(day, e);
    }
    return [...byDay.entries()]
      .map(([day, { sum, n }]) => ({ day, avg: Math.round((sum / n) * 10) / 10 }))
      .sort((a, b) => a.day.localeCompare(b.day));
  }, [rankings]);

  if (isLoading) return <Spinner label={t("common.loading")} />;
  if (projects.length === 0) return <ProjectsEmpty />;

  return (
    <div>
      <PageHeader title={t("dashboard.title")} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label={t("dashboard.seoScore")}
          value={latest ? `${latest.seoScore}` : "—"}
          suffix="/100"
        />
        <Kpi label={t("dashboard.keywords")} value={`${keywords?.length ?? 0}`} />
        <Kpi
          label={t("dashboard.avgPosition")}
          value={avgPosition !== null ? `${avgPosition}` : "—"}
        />
        <Kpi
          label={t("dashboard.criticalIssues")}
          value={latest ? `${latest.issuesCritical}` : "—"}
          tone={latest && latest.issuesCritical > 0 ? "danger" : undefined}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-4 text-sm font-medium text-text-2">
            {t("dashboard.rankingTrend")}
          </h2>
          {trend.length === 0 ? (
            <EmptyState>{t("common.noData")}</EmptyState>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={trend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="#1E1E2E" vertical={false} />
                <XAxis
                  dataKey="day"
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  stroke="#1E1E2E"
                />
                <YAxis
                  reversed
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  stroke="#1E1E2E"
                />
                <Tooltip
                  contentStyle={{
                    background: "#111118",
                    border: "1px solid #1E1E2E",
                    borderRadius: 8,
                    color: "#F1F5F9",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="avg"
                  stroke="#3B82F6"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card>
          <h2 className="mb-4 text-sm font-medium text-text-2">
            {t("dashboard.topMovers")}
          </h2>
          <TopMovers keywords={keywords ?? []} />
        </Card>
      </div>

      {!latest && <p className="mt-6 text-sm text-text-2">{t("dashboard.noAudit")}</p>}
    </div>
  );
}

function Kpi({
  label,
  value,
  suffix,
  tone,
}: {
  label: string;
  value: string;
  suffix?: string;
  tone?: "danger";
}) {
  return (
    <Card>
      <p className="text-sm text-text-2">{label}</p>
      <p className={`mt-2 font-mono text-3xl ${tone === "danger" ? "text-danger" : ""}`}>
        {value}
        {suffix && <span className="text-base text-text-2">{suffix}</span>}
      </p>
    </Card>
  );
}

function TopMovers({
  keywords,
}: {
  keywords: {
    term: string;
    rankings: { position: number; previousPosition: number | null }[];
  }[];
}) {
  const movers = keywords
    .map((k) => {
      const r = k.rankings[0];
      if (!r || r.previousPosition == null) return null;
      return {
        term: k.term,
        delta: r.previousPosition - r.position,
        position: r.position,
      };
    })
    .filter(
      (m): m is { term: string; delta: number; position: number } => !!m && m.delta !== 0,
    )
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 6);

  if (movers.length === 0) return <p className="text-sm text-text-2">—</p>;

  return (
    <ul className="space-y-2">
      {movers.map((m) => (
        <li key={m.term} className="flex items-center justify-between text-sm">
          <span className="truncate text-text-1">{m.term}</span>
          <span
            className={`inline-flex items-center gap-1 font-mono ${
              m.delta > 0 ? "text-success" : "text-danger"
            }`}
          >
            {m.delta > 0 ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
            {Math.abs(m.delta)}
          </span>
        </li>
      ))}
    </ul>
  );
}
