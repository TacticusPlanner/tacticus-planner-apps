import { useSyncExternalStore } from "react"
import { useTranslation } from "react-i18next"
import { Progress } from "@workspace/ui/components/progress"

import type { SearchProgressStore } from "../../model/plan-wizard/search-progress"

/** The upgrade search's progress (spec: the search shows its progress): a bar of how far the upgrade
 *  being looked for is, under one label. No total or time left: the search stops once nothing gains,
 *  which can't be known ahead. Before the search reports anything (run inputs settling, farming times
 *  loading) the bar is indeterminate. */
export function SearchProgressBar({ store }: { store: SearchProgressStore }) {
  const { t } = useTranslation("legendaryEvents")
  const progress = useSyncExternalStore(store.subscribe, store.get)
  const started =
    progress !== null && (progress.round > 1 || progress.fraction > 0)
  return (
    <div
      className="flex w-full flex-col gap-1"
      data-testid="plan-wizard-search-progress"
    >
      <p className="text-sm text-muted-foreground">
        {t("planWizard.target.estimating")}
      </p>
      <Progress
        aria-label={t("planWizard.target.searchProgressLabel")}
        className={started ? "h-1" : "h-1 animate-pulse"}
        value={started ? Math.round(progress.fraction * 100) : null}
      />
    </div>
  )
}
