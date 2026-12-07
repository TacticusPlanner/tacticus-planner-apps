import { useSyncExternalStore } from "react"
import { useTranslation } from "react-i18next"
import { Progress } from "@workspace/ui/components/progress"

import type { SearchProgressStore } from "../../model/plan-wizard/search-progress"

/** The upgrade search's progress (spec: the search shows its progress): the upgrade being looked
 *  for and a bar of how far that one is. No total or time left: the search stops once nothing
 *  gains, which can't be known ahead. Before the search reports anything (run inputs settling,
 *  farming times loading) the bar is indeterminate. */
export function SearchProgressBar({ store }: { store: SearchProgressStore }) {
  const { t } = useTranslation("legendaryEvents")
  const progress = useSyncExternalStore(store.subscribe, store.get)
  const started =
    progress !== null && (progress.round > 1 || progress.fraction > 0)
  return (
    <div
      className="flex flex-col gap-1.5"
      data-testid="plan-wizard-search-progress"
    >
      <Progress
        aria-label={t("planWizard.target.searchProgressLabel")}
        className={started ? undefined : "animate-pulse"}
        value={started ? Math.round(progress.fraction * 100) : null}
      />
      <p className="text-xs text-muted-foreground">
        {started
          ? t("planWizard.target.searchProgress", { round: progress.round })
          : t("planWizard.target.estimating")}
      </p>
    </div>
  )
}
