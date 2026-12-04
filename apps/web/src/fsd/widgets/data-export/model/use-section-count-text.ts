import { useTranslation } from "react-i18next"

import type { ExportSection } from "./export-sections"
import type { ExportCounts, SectionStatus } from "./use-export-inputs"

/** The one-line count under each section ("142 characters, 18 MoWs", comma-separated), a failure
 *  note when its read failed, or null while it loads (the dialog shows a skeleton line then). */
export function useSectionCountText(counts: ExportCounts) {
  const { t, i18n } = useTranslation()
  const list = (parts: string[]) =>
    new Intl.ListFormat(i18n.language, {
      style: "short",
      type: "unit",
    }).format(parts)

  return (section: ExportSection, status: SectionStatus): string | null => {
    if (status === "loading") return null
    if (status === "error") return t("dataExport.notLoaded")
    switch (section) {
      case "collection": {
        const parts = [
          t("dataExport.counts.characters", { count: counts.characters }),
          t("dataExport.counts.mows", { count: counts.mows }),
        ]
        if (counts.lockedUnits > 0) {
          parts.push(
            t("dataExport.counts.lockedUnits", { count: counts.lockedUnits })
          )
        }
        return list(parts)
      }
      case "inventory":
        return list([
          t("dataExport.counts.upgrades", { count: counts.upgrades }),
          t("dataExport.counts.equipment", { count: counts.equipment }),
        ])
      case "goals": {
        const goals = t("dataExport.counts.goals", { count: counts.goals })
        return counts.archivedGoals > 0
          ? t("dataExport.counts.withArchived", {
              goals,
              count: counts.archivedGoals,
            })
          : goals
      }
      case "projects":
        return t("dataExport.counts.projects", { count: counts.projects })
      case "teams":
        return t("dataExport.counts.teams", { count: counts.teams })
      case "campaignProgress":
        return t("dataExport.counts.campaigns", { count: counts.campaigns })
    }
  }
}
