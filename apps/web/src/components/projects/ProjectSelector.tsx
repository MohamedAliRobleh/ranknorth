import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, ChevronDown } from "lucide-react";
import { useActiveProject } from "@/hooks/useActiveProject";
import { useCreateProject } from "@/hooks/useResources";
import { Button } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";

export function ProjectSelector() {
  const { t } = useTranslation();
  const { projects, activeProject, setActiveProject } = useActiveProject();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex items-center gap-2">
      <div className="relative">
        <select
          value={activeProject?.id ?? ""}
          onChange={(e) => setActiveProject(e.target.value)}
          disabled={projects.length === 0}
          className="appearance-none rounded-lg border border-border bg-surface py-1.5 pl-3 pr-8 text-sm text-text-1 focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
        >
          {projects.length === 0 && <option value="">{t("project.none")}</option>}
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <ChevronDown
          size={14}
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-text-2"
        />
      </div>
      <Button variant="ghost" onClick={() => setOpen(true)} className="px-2.5">
        <Plus size={16} />
      </Button>
      <CreateProjectModal open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

function CreateProjectModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const create = useCreateProject();
  const { setActiveProject } = useActiveProject();
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [language, setLanguage] = useState<"FR" | "EN">("FR");

  async function submit() {
    if (!name || !domain) return;
    const res = await create.mutateAsync({ name, domain, language });
    setActiveProject(res.project.id);
    setName("");
    setDomain("");
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title={t("project.create")}>
      <div className="space-y-4">
        <Field label={t("project.name")}>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input"
            placeholder="Mon site"
          />
        </Field>
        <Field label={t("project.domain")}>
          <input
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            className="input"
            placeholder="example.ca"
          />
        </Field>
        <Field label={t("project.language")}>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as "FR" | "EN")}
            className="input"
          >
            <option value="FR">Français</option>
            <option value="EN">English</option>
          </select>
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={submit} disabled={create.isPending || !name || !domain}>
            {t("common.create")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-text-2">{label}</span>
      {children}
    </label>
  );
}
