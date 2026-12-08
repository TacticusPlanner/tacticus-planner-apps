import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import {
  RunForecastSection,
  TokenPlanList,
} from "@/features/legendary-event-tokens"

import { eventUnitChipData } from "@/entities/legendary-event"
import type { LegendaryEventLaneId } from "@/entities/legendary-event"
import { storedPreference } from "@/shared/lib"

import { rosterMap } from "../../model/legendary-event/teams/teams.view-model"

import type { PlanDraft } from "../../model/plan-wizard/use-plan-draft"
import type { PlanSource } from "../../model/plan-wizard/use-plan-source"

// The wizard remembers its own open state, apart from the event page's sections.
const TOKEN_PLAN_OPEN_KEY = storedPreference(
  "legendaryEvents",
  "planWizardTokenPlanOpen"
)
const RUN_FORECAST_OPEN_KEY = storedPreference(
  "legendaryEvents",
  "planWizardRunForecastOpen"
)

/**
 * Step 4 (spec: runs and tokens step shows its content): the token plan and run forecast of the
 * draft teams on the run inputs chosen on the Target step, open by default and not reported as the
 * event page's expand events. The leftover-tokens line opens the Teams step on that lane.
 */
export function RunsStep({
  draft,
  source,
  onOpenTeams,
}: {
  draft: PlanDraft
  source: Extract<PlanSource, { status: "ready" }>
  onOpenTeams: (laneId: LegendaryEventLaneId) => void
}) {
  const { t } = useTranslation("legendaryEvents")
  const isMobile = useIsMobile()
  const { event } = source
  const roster = source.inputs.roster
  // The team popovers' chips show rank, rarity and abilities from the synced roster.
  const chipOf = useMemo(() => {
    // An unsynced roster reads as empty: ownership is then unknown, not "not owned".
    const rosterById = roster.length > 0 ? rosterMap(roster) : undefined
    return (unitId: string) => eventUnitChipData(unitId, rosterById)
  }, [roster])
  return (
    <section className="flex flex-col gap-6" data-testid="plan-wizard-runs">
      <h2 className="text-lg font-semibold">{t("planWizard.steps.runs")}</h2>
      {/* The forecast leads, as on the Plan tab (audit X2, W12). */}
      <RunForecastSection
        defaultOpen
        eventId={event.id}
        headlineRun={draft.horizon}
        isMobile={isMobile}
        // One verdict in the summary's unit, and leftovers only through the target run (LE audit
        // 4, N5).
        leftoverThrough={draft.horizon}
        target={
          draft.chosenTarget?.kind === "points"
            ? {
                step: draft.chosenTarget.step,
                points: draft.chosenTarget.points,
              }
            : undefined
        }
        onOpenTeams={(laneId) => onOpenTeams(laneId)}
        openPreference={RUN_FORECAST_OPEN_KEY}
        trackExpand={false}
        view={draft.tokenView}
      />
      <TokenPlanList
        chipOf={chipOf}
        event={event}
        eventId={event.id}
        defaultOpen
        isMobile={isMobile}
        openPreference={TOKEN_PLAN_OPEN_KEY}
        trackExpand={false}
        view={draft.tokenView}
      />
    </section>
  )
}
