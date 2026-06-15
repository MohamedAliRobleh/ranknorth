import { useTranslation } from "react-i18next";
import { EmptyState } from "@/components/ui/primitives";

export function ProjectsEmpty() {
  const { t } = useTranslation();
  return <EmptyState>{t("project.noneYet")}</EmptyState>;
}
