// Resolves the active project: the stored selection, falling back to the first.
import { useEffect } from "react";
import { useProjects, type Project } from "./useResources";
import { useProjectStore } from "@/store/useProjectStore";

export function useActiveProject(): {
  projects: Project[];
  activeProject: Project | null;
  activeProjectId: string | null;
  setActiveProject: (id: string) => void;
  isLoading: boolean;
} {
  const { data: projects = [], isLoading } = useProjects();
  const { activeProjectId, setActiveProject } = useProjectStore();

  // Default to the first project once loaded if nothing valid is selected.
  useEffect(() => {
    if (projects.length === 0) return;
    const valid = projects.some((p) => p.id === activeProjectId);
    if (!valid) setActiveProject(projects[0]!.id);
  }, [projects, activeProjectId, setActiveProject]);

  const activeProject =
    projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null;

  return {
    projects,
    activeProject,
    activeProjectId: activeProject?.id ?? null,
    setActiveProject,
    isLoading,
  };
}
