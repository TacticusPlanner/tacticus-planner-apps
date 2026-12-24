import { useTranslation } from "react-i18next"
import { ArrowRight, Check, TriangleAlert } from "lucide-react"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { Pressable } from "@workspace/ui/components/pressable"
import {
  SelectionGroup,
  SelectionItem,
} from "@workspace/ui/components/selection-group"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"

import type { LegendaryEventRun } from "@/entities/legendary-event"
import {
  formatEstimateDate,
  formatShortDate,
  useDateLocale,
} from "@/shared/lib"
import { EntityIcon } from "@/shared/ui"

import type {
  GoalPlacement,
  MovedPlan,
} from "../../model/plan-wizard/plan-placement"
import type { GoalPlacementState } from "../../model/plan-wizard/use-goal-placement"
import type { PlacementOutcome } from "../../model/plan-wizard/use-placed-goals"

const PLACEMENTS = ["first", "after"] as const

/**
 * When the plan's goals are farmed (spec: when the goals are farmed): before the player's other goals
 * or after them, each with the date it gives and, for First, the other Legendary Event plans it moves.
 * Without other goals there is nothing to choose, so it only says when they are ready.
 */
export function GoalPlacementChoice({
  state,
  onChoose,
  run,
  locked,
}: {
  state: GoalPlacementState
  onChoose: (placement: GoalPlacement) => void
  /** The run the plan is for. */
  run: LegendaryEventRun
  /** Create has run: the choice is fixed. */
  locked: boolean
}) {
  const { t } = useTranslation("legendaryEvents")
  if (state.status === "none") return null
  return (
    <section
      className="flex flex-col gap-3"
      data-testid="plan-wizard-placement"
    >
      <h3 className="font-semibold">{t("planWizard.placement.heading")}</h3>
      {state.status === "loading" ? (
        <div className="grid gap-3 md:grid-cols-2">
          <span className="sr-only" role="status">
            {t("planWizard.placement.loading")}
          </span>
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : null}
      {state.status === "ready" && !state.choosable ? (
        <p className="text-sm">
          <OutcomeText outcome={state.after} run={run} />
        </p>
      ) : null}
      {state.status === "failed" ||
      (state.status === "ready" && state.choosable) ? (
        <SelectionGroup
          aria-label={t("planWizard.placement.heading")}
          className="grid items-start gap-3 md:grid-cols-2"
          disabled={locked}
          onValueChange={(value) => {
            // Pressing the picked one again clears a selection group: the choice always has one.
            const picked = PLACEMENTS.find((entry) => entry === value)
            if (picked) onChoose(picked)
          }}
          value={state.placement}
        >
          {PLACEMENTS.map((placement) => {
            const checked = state.placement === placement
            return (
              <div
                className={cn(
                  "flex min-w-0 flex-col rounded-xl border",
                  checked ? "border-primary bg-primary/10" : "bg-card"
                )}
                data-checked={checked}
                data-testid={`plan-wizard-placement-${placement}`}
                key={placement}
              >
                <SelectionItem asChild value={placement}>
                  <Pressable className="flex min-h-11 w-full items-start gap-2 rounded-xl p-3 text-left text-sm">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border",
                        checked && "border-primary bg-primary"
                      )}
                    >
                      {checked ? (
                        <Check className="size-icon-xs text-primary-foreground" />
                      ) : null}
                    </span>
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className="font-medium">
                        {t(`planWizard.placement.${placement}.label`)}
                      </span>
                      {state.status === "ready" ? (
                        <OutcomeText outcome={state[placement]} run={run} />
                      ) : null}
                      <span className="text-muted-foreground">
                        {t(`planWizard.placement.${placement}.others`)}
                      </span>
                    </span>
                  </Pressable>
                </SelectionItem>
                {placement === "first" &&
                state.status === "ready" &&
                state.moved.length > 0 ? (
                  <MovedPlans plans={state.moved} />
                ) : null}
              </div>
            )
          })}
        </SelectionGroup>
      ) : null}
      {state.status === "failed" ? (
        <p className="text-sm text-muted-foreground" role="status">
          {t("planWizard.placement.failed")}
        </p>
      ) : null}
    </section>
  )
}

/** When the goals are ready against the run, as a warning when that is too late. */
function OutcomeText({
  outcome,
  run,
}: {
  outcome: PlacementOutcome
  run: LegendaryEventRun
}) {
  const { t } = useTranslation("legendaryEvents")
  const dateLocale = useDateLocale()
  const { date, fit, undated, needOrbs, inTime, of } = outcome
  const notFarmable = undated - needOrbs
  const undatedText =
    undated > 0
      ? [
          notFarmable > 0
            ? t("planWizard.placement.undated", { count: notFarmable })
            : null,
          needOrbs > 0
            ? t("planWizard.placement.needOrbs", { count: needOrbs })
            : null,
        ]
          .filter((part) => part !== null)
          .join(" ")
      : null
  if (date === null) {
    return <span>{undatedText ?? t("planWizard.placement.nothingToFarm")}</span>
  }
  const values = {
    date: formatEstimateDate(date, dateLocale, "shortWithYear"),
    run,
  }
  // "All" only when every goal has a date.
  const some = undated > 0
  let text = t(
    some ? "planWizard.placement.readySome" : "planWizard.placement.ready",
    values
  )
  if (fit?.fits) {
    text = t(
      some
        ? "planWizard.placement.readyInTimeSome"
        : "planWizard.placement.readyInTime",
      values
    )
  }
  if (fit?.fits === false) {
    text = t(
      fit.duringEvent
        ? "planWizard.placement.readyDuring"
        : "planWizard.placement.readyLate",
      values
    )
  }
  const late = fit?.fits === false
  return (
    <span className="flex flex-col gap-1">
      <span
        className={cn(
          "flex items-start gap-1.5",
          late && "text-warning-foreground"
        )}
        data-late={late}
        data-testid="plan-wizard-placement-ready"
      >
        {late ? (
          <TriangleAlert aria-hidden="true" className="size-icon shrink-0" />
        ) : null}
        <span>{text}</span>
      </span>
      {late && inTime > 0 ? (
        <span data-testid="plan-wizard-placement-in-time">
          {t("planWizard.placement.someInTime", { count: inTime, of, run })}
        </span>
      ) : null}
      {undatedText === null ? null : <span>{undatedText}</span>}
    </span>
  )
}

/** A plan that was late already still loses goals it had ready for its run: those are the news. */
const outcomeKey = ({ late, inTime }: MovedPlan) =>
  late === "already" && inTime.to < inTime.from ? "fewer" : late

function MovedPlans({ plans }: { plans: readonly MovedPlan[] }) {
  const { t } = useTranslation("legendaryEvents")
  const dateLocale = useDateLocale()
  return (
    <div
      className="flex flex-col gap-2 border-t px-3 py-2 text-sm"
      data-testid="plan-wizard-placement-moved"
    >
      <p>{t("planWizard.placement.moves", { count: plans.length })}</p>
      <ul className="flex flex-col gap-2">
        {plans.map((plan) => (
          <li
            className="flex items-start gap-2"
            data-late={plan.late}
            data-testid="plan-wizard-placement-moved-plan"
            key={plan.projectId}
          >
            <EntityIcon
              alt=""
              className="shrink-0 rounded-full"
              size="portrait-sm"
              src={characterIcon(plan.eventId as UnitId)}
            />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="flex flex-wrap items-center justify-between gap-x-3">
                <span className="min-w-0 font-medium">{plan.name}</span>
                {plan.to > plan.from ? (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <span className="text-muted-foreground">
                      {formatEstimateDate(
                        plan.from,
                        dateLocale,
                        "shortWithYear"
                      )}
                    </span>
                    <ArrowRight
                      aria-label={t("planWizard.placement.movesTo")}
                      className="size-icon-sm shrink-0 text-muted-foreground"
                    />
                    <span className="font-medium">
                      {formatEstimateDate(plan.to, dateLocale, "shortWithYear")}
                    </span>
                  </span>
                ) : null}
              </p>
              <p
                className={cn(
                  "flex items-start gap-1.5",
                  plan.late === "no"
                    ? "text-muted-foreground"
                    : "text-warning-foreground"
                )}
              >
                {plan.late === "no" ? null : (
                  <TriangleAlert
                    aria-hidden="true"
                    className="size-icon shrink-0"
                  />
                )}
                <span>
                  {t(`planWizard.placement.movedLate.${outcomeKey(plan)}`, {
                    run: plan.run,
                    ...plan.inTime,
                    date: t(
                      plan.guessed
                        ? "planWizard.placement.around"
                        : "planWizard.placement.on",
                      { date: formatShortDate(plan.startMs, dateLocale) }
                    ),
                  })}
                </span>
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
