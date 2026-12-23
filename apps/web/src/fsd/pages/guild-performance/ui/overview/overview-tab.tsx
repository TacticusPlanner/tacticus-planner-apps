import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"

import { EmptyState } from "@/shared/ui"

import { useSeasonlessContext } from "../../model/performance-context"
import { useReadiness } from "../../model/use-readiness"
import { LoadFailure } from "../performance-states"
import { ReadinessBody, ReadinessSkeleton } from "../readiness/readiness-body"
import { CompFilter } from "./comp-filter"
import { CurrentBoss } from "./current-boss"

/**
 * Guild Raid › Overview (spec: guild-performance-overview): where the raid is now and who should hit next. The boss
 * card and the readiness roster read on their own, so one failing leaves the other.
 */
export function OverviewTab() {
  const { t } = useTranslation("guildPerformance")
  const { flags, locale, view, base } = useSeasonlessContext()
  const readiness = useReadiness(flags)
  const [comp, setPicked] = useState<string | null>(null)
  // Below Whole guild there is no comp row to clear a comp picked before.
  const picked = flags.seesOthers ? comp : null

  return (
    <div className="flex flex-col gap-4" data-testid="overview-tab">
      <CurrentBoss
        base={base}
        flags={flags}
        locale={locale}
        totals={readiness.status === "ready" ? readiness.live.totals : null}
        view={view}
      />
      {readiness.status === "loading" ? (
        <ReadinessSkeleton />
      ) : readiness.status === "failed" ? (
        <LoadFailure retry={readiness.retry} season={null} />
      ) : (
        <ReadinessBody
          comps={
            flags.seesOthers
              ? (rows) => (
                  <CompFilter onPick={setPicked} picked={picked} rows={rows} />
                )
              : null
          }
          flags={flags}
          live={readiness.live}
          locale={locale}
          noMatch={
            <EmptyState
              actions={
                <Button onClick={() => setPicked(null)} variant="outline">
                  {t("overview.comps.clear")}
                </Button>
              }
              testId="overview-no-match"
              title={t("overview.comps.noMatch")}
              variant="no-match"
            />
          }
          rowFilter={
            picked === null ? undefined : (row) => row.compIds.includes(picked)
          }
        />
      )}
    </div>
  )
}
