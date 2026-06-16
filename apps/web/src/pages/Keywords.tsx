import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowDown, ArrowUp, Minus, RefreshCw, Layers, Plus } from "lucide-react";
import { useActiveProject } from "@/hooks/useActiveProject";
import {
  useKeywords,
  useAddKeywords,
  useCheckRankings,
  useClusterKeywords,
  type Keyword,
} from "@/hooks/useResources";
import {
  Button,
  Badge,
  EmptyState,
  PageHeader,
  Spinner,
} from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { ProjectsEmpty } from "@/components/projects/ProjectsEmpty";

export function Keywords() {
  const { t } = useTranslation();
  const { activeProjectId, projects, isLoading } = useActiveProject();
  const { data: keywords, isLoading: kwLoading } = useKeywords(activeProjectId);
  const check = useCheckRankings(activeProjectId);
  const cluster = useClusterKeywords(activeProjectId);
  const [open, setOpen] = useState(false);

  if (isLoading) return <Spinner label={t("common.loading")} />;
  if (projects.length === 0) return <ProjectsEmpty />;

  return (
    <div>
      <PageHeader title={t("keywords.title")}>
        <Button
          variant="ghost"
          onClick={() => cluster.mutate()}
          disabled={cluster.isPending}
        >
          <Layers size={16} /> {t("keywords.cluster_action")}
        </Button>
        <Button variant="ghost" onClick={() => check.mutate()} disabled={check.isPending}>
          <RefreshCw size={16} /> {t("keywords.checkRankings")}
        </Button>
        <Button onClick={() => setOpen(true)}>
          <Plus size={16} /> {t("keywords.add")}
        </Button>
      </PageHeader>

      {kwLoading ? (
        <Spinner label={t("common.loading")} />
      ) : !keywords || keywords.length === 0 ? (
        <EmptyState>{t("keywords.empty")}</EmptyState>
      ) : (
        <div className="glass overflow-hidden rounded-xl">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-text-2">
              <tr>
                <Th>{t("keywords.term")}</Th>
                <Th>{t("keywords.position")}</Th>
                <Th>{t("keywords.change")}</Th>
                <Th>{t("keywords.volume")}</Th>
                <Th>{t("keywords.difficulty")}</Th>
                <Th>{t("keywords.intent")}</Th>
              </tr>
            </thead>
            <tbody>
              {keywords.map((k) => (
                <Row key={k.id} kw={k} notRanked={t("keywords.notRanked")} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AddKeywordsModal
        open={open}
        onClose={() => setOpen(false)}
        projectId={activeProjectId}
      />
    </div>
  );
}

function Row({ kw, notRanked }: { kw: Keyword; notRanked: string }) {
  const r = kw.rankings[0];
  const delta = r && r.previousPosition != null ? r.previousPosition - r.position : null;
  return (
    <tr className="border-b border-border/50 last:border-0">
      <Td className="text-text-1">{kw.term}</Td>
      <Td className="font-mono">
        {r ? r.position : <span className="text-text-2">{notRanked}</span>}
      </Td>
      <Td>
        {delta == null || delta === 0 ? (
          <span className="inline-flex items-center text-text-2">
            <Minus size={14} />
          </span>
        ) : (
          <span
            className={`inline-flex items-center gap-1 font-mono ${
              delta > 0 ? "text-success" : "text-danger"
            }`}
          >
            {delta > 0 ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
            {Math.abs(delta)}
          </span>
        )}
      </Td>
      <Td className="font-mono text-text-2">{kw.searchVolume ?? "—"}</Td>
      <Td className="font-mono text-text-2">{kw.difficulty ?? "—"}</Td>
      <Td>{kw.intent ? <Badge tone="primary">{kw.intent}</Badge> : "—"}</Td>
    </tr>
  );
}

function AddKeywordsModal({
  open,
  onClose,
  projectId,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string | null;
}) {
  const { t } = useTranslation();
  const add = useAddKeywords(projectId);
  const [text, setText] = useState("");

  async function submit() {
    const terms = text
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    if (terms.length === 0) return;
    await add.mutateAsync(terms);
    setText("");
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title={t("keywords.add")}>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        placeholder={t("keywords.addPlaceholder")}
        className="input resize-none"
      />
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button onClick={submit} disabled={add.isPending || !text.trim()}>
          {t("common.add")}
        </Button>
      </div>
    </Modal>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return <th className="px-4 py-3 font-medium">{children}</th>;
}
function Td({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <td className={`px-4 py-3 ${className}`}>{children}</td>;
}
