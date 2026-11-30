import { useTranslation } from "react-i18next"

import { ProjectSelect } from "@/entities/project"

import type { useInventoryProject } from "../../model/use-inventory-project"

/** The project the tab's needs are for, first in its toolbar's Find slot (as on Insights). */
export function InventoryProjectSelect({
  project,
  testId,
}: {
  project: ReturnType<typeof useInventoryProject>
  testId: string
}) {
  const { t } = useTranslation("inventory")
  return (
    <ProjectSelect
      allowAll
      label={t("project.label")}
      onProjectIdChange={project.setProjectId}
      projectId={project.projectId}
      projects={project.projects}
      testId={testId}
    />
  )
}
