import { useMemo } from "react"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import {
  RunForecastSection,
  TokenPlanList,
} from "@/features/legendary-event-tokens"

import { eventUnitChipData } from "@/entities/legendary-event"
import type { LegendaryEventLaneId } from "@/entities/legendary-event"
import { storedPreference } from "@/shared/lib"

import { useEventCurrencyIcon } from "../../model/legendary-event/use-event-currency-icon"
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
 * The runs on Review (spec: review shows the forecast and the token plan): the run forecast and token
 * plan of the draft teams on the run inputs chosen on the Target step, closed until opened and not
 * reported as the event page's expand events. The leftover-tokens line opens the Teams step on that
 * lane, until Create has run.
 */
export function PlanForecast({
  draft,
  source,
  onOpenTeams,
}: {
  draft: PlanDraft
  source: Extract<PlanSource, { status: "ready" }>
  /** Absent once the plan is fixed: the line is then plain text. */
  onOpenTeams?: (laneId: LegendaryEventLaneId) => void
}) {
  const isMobile = useIsMobile()
  const currencyIcon = useEventCurrencyIcon(source.event.id)
  const { event } = source
  const roster = source.inputs.roster
  // The team popovers' chips show rank, rarity and abilities from the synced roster.
  const chipOf = useMemo(() => {
    // An unsynced roster reads as empty: ownership is then unknown, not "not owned".
    const rosterById = roster.length > 0 ? rosterMap(roster) : undefined
    return (unitId: string) => eventUnitChipData(unitId, rosterById)
  }, [roster])
  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="plan-wizard-runs">
      {/* The forecast leads, as on the Plan tab (audit X2, W12). */}
      <RunForecastSection
        currencyIcon={currencyIcon}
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
        onOpenTeams={onOpenTeams}
        openPreference={RUN_FORECAST_OPEN_KEY}
        trackExpand={false}
        view={draft.tokenView}
      />
      <TokenPlanList
        chipOf={chipOf}
        event={event}
        eventId={event.id}
        isMobile={isMobile}
        openPreference={TOKEN_PLAN_OPEN_KEY}
        trackExpand={false}
        view={draft.tokenView}
      />
    </div>
  )
}
