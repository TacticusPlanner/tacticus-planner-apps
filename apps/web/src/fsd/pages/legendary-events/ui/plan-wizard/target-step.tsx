import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react"
import type { KeyboardEvent, ReactNode } from "react"
import { Trans, useTranslation } from "react-i18next"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import type {
  AscensionStep,
  LegendaryEventRun,
} from "@/entities/legendary-event"
import { RunInputsForm } from "@/features/legendary-event-plan"
import {
  dateTimeFormat,
  formatDateRangeParts,
  formatShortDate,
  useDateLocale,
  readPreference,
  storedPreference,
  writePreference,
  numberFormat,
} from "@/shared/lib"
import type { StoredPreference } from "@/shared/lib"
import { CollapsibleSection, CompactProgression } from "@/shared/ui"

import { legendaryEventRunWindow } from "@/entities/legendary-event"
import { RosterPotentialMap } from "../legendary-event/roster-potential-map"
import { RunSyncLine } from "../legendary-event/run-sync-line"
import { planPotentials } from "../../model/plan-wizard/plan-potential"
import { TargetCard } from "./target-card"
import { SearchProgressBar } from "./search-progress-bar"
import {
  runAssumptions,
  targetPrice,
} from "../../model/plan-wizard/target-step.model"
import { useCloseTarget } from "../../model/plan-wizard/use-close-target"
import { CloseTarget } from "./close-target"
import type { PlanDraft } from "../../model/plan-wizard/use-plan-draft"
import type { PlanSource } from "../../model/plan-wizard/use-plan-source"

const ASSUMPTIONS_OPEN = storedPreference(
  "legendaryEvents",
  "planWizardAssumptionsOpen"
)

/** Step 1 (spec: target step leads with the choice): the run the target is reached by, with
 *  its announced or guessed end, then one card per step after
 *  the unit's progression with its points, verdict and ceiling bar, the highest step within
 *  reach, the run inputs in a collapsed Assumptions panel (missions and paid options change the
 *  points, so the verdicts follow them), and every lane's roster potential under Why this
 *  verdict?. */
export function TargetStep({
  draft,
  source,
  onChosen,
}: {
  draft: PlanDraft
  source: Extract<PlanSource, { status: "ready" }>
  /** Reports the player's own choice once its verdict is final. */
  onChosen: (step: AscensionStep) => void
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const dateLocale = useDateLocale()
  const number = numberFormat(i18n.language)
  const month = dateTimeFormat(dateLocale, {
    month: "short",
    year: "numeric",
  })
  const { runDates } = source
  const name = source.inputs.nameOf(source.event.id)
  const shards = source.inputs.progress?.currentShards
  const points = source.inputs.progress?.currentPoints
  const eventUnit = source.inputs.eventUnit
  const exploring =
    draft.recommendations.status === "estimating" ||
    draft.recommendations.status === "running"
  // Run-input edits not yet planned, or a search in progress: verdicts are being rechecked.
  const busy = exploring || draft.settling
  const lastVerdicts = useMemo(
    () =>
      new Map(
        draft.lastSettledOptions.options.map((option) => [
          option.target.step,
          option.verdict,
        ])
      ),
    [draft.lastSettledOptions]
  )
  const isMobile = useIsMobile()
  const { inputs, runs, horizon, horizonRuns } = draft
  // The potential maps follow the ticks at deferred priority.
  const evaluation = useDeferredValue(draft.evaluation)
  const potentials = useMemo(
    () => planPotentials(inputs, evaluation, horizonRuns),
    [inputs, evaluation, horizonRuns]
  )
  const cards = useRef(new Map<AscensionStep, HTMLButtonElement>())
  // The preselected (or newly chosen) card scrolls into view, so on a phone the pick isn't below
  // the fold while the card above it reads as the choice (LE audit 4, W3).
  const selected = draft.target
  useEffect(() => {
    if (selected === null) return
    const card = cards.current.get(selected)
    if (typeof card?.scrollIntoView === "function") {
      card.scrollIntoView({ block: "nearest" })
    }
  }, [selected])
  const options = draft.options.options
  const syncedCeiling = draft.syncedCeiling ?? 0
  const upgradedCeiling =
    "upgradedCeiling" in draft.recommendations
      ? draft.recommendations.upgradedCeiling
      : syncedCeiling
  const choose = (step: AscensionStep) => {
    draft.chooseTarget(step)
    onChosen(step)
  }
  // Arrow keys move the choice within the group, as native radios do.
  const onCardKey = (event: KeyboardEvent<HTMLButtonElement>, at: number) => {
    const delta = arrowDelta(event.key)
    if (delta === 0) return
    event.preventDefault()
    const next = options[(at + delta + options.length) % options.length]
    if (!next) return
    choose(next.target.step)
    cards.current.get(next.target.step)?.focus()
  }
  const assumptions = runAssumptions(source.event, draft.economy, horizonRuns)
  const assumptionsSummary = [
    ...assumptions.map((entry) =>
      [
        t("planWizard.assumptions.run", {
          run: entry.run,
          missions: number.format(entry.missions),
          of: number.format(entry.of),
        }),
        ...(entry.bundle ? [t("planWizard.assumptions.bundle")] : []),
      ].join(" · ")
    ),
    ...(draft.economy.showPaidOptions
      ? [t("planWizard.assumptions.paidOn")]
      : []),
  ].join(" · ")

  const windowOf = (run: number) => {
    const start = runDates.starts.find((entry) => entry.run === run)
    return start ? legendaryEventRunWindow(start) : null
  }
  const horizonWindow = windowOf(horizon)
  const close = useCloseTarget(draft)
  // The last playable day of an announced run: one ending at 00:00 UTC on Dec 20 is last played on
  // Dec 19 (LE audit 4, N8).
  const announcedEnd =
    horizonWindow === null || horizonWindow.guessed
      ? null
      : formatShortDate(
          horizonWindow.endMs - 1,
          dateLocale,
          source.inputs.nowMs
        )
  const deadline =
    horizonWindow === null
      ? t("planWizard.target.runDatesUnknown", { run: horizon })
      : t("planWizard.target.runEndsGuessed", {
          run: horizon,
          date: formatShortDate(
            horizonWindow.endMs,
            dateLocale,
            source.inputs.nowMs
          ),
        })
  const runLabel = (run: number) => {
    const window = windowOf(run)
    if (window === null) return t("runDates.unknown")
    return window.guessed
      ? t("runDates.guessed", { date: month.format(window.startMs) })
      : t(
          "runDates.window",
          formatDateRangeParts(
            window.startMs,
            window.endMs,
            dateLocale,
            source.inputs.nowMs
          )
        )
  }

  return (
    <section className="flex flex-col gap-4" data-testid="plan-wizard-target">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">
          {announcedEnd === null
            ? t("planWizard.target.heading", { name, run: horizon })
            : t("planWizard.target.headingBy", { name, date: announcedEnd })}
        </h2>
        {announcedEnd === null ? (
          <p
            className="text-sm text-muted-foreground"
            data-testid="plan-wizard-deadline"
          >
            {deadline}
          </p>
        ) : null}
        {/* Where the unit stands now: its stars once unlocked, never "0 shards" for a unit
            already at 3 red stars (LE audit 4, N7). */}
        {eventUnit ? (
          <p
            className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground"
            data-testid="plan-wizard-target-now"
          >
            {/* The stars as icons (ui-style-guide rule 6), named by their text. */}
            <Trans
              components={{
                stars: (
                  <CompactProgression value={eventUnit.progressionIndex} />
                ),
              }}
              i18nKey="planWizard.target.now"
              ns="legendaryEvents"
              values={{ name, points: number.format(points ?? 0) }}
            />
          </p>
        ) : shards === undefined ? null : (
          <p
            className="text-sm text-muted-foreground"
            data-testid="plan-wizard-target-now"
          >
            {t("planWizard.target.nowLocked", {
              name,
              shards: number.format(shards),
              points: number.format(points ?? 0),
            })}
          </p>
        )}
        {/* The plan is only as good as the roster it reads (REQ-344). */}
        <span className="text-sm text-muted-foreground">
          <RunSyncLine testId="plan-wizard-sync" />
        </span>
      </div>
      {runs.length > 1 ? (
        <RunPicker
          currentRun={inputs.resolution.currentRun}
          datesOf={runLabel}
          horizon={horizon}
          onChoose={draft.chooseHorizon}
          runs={runs}
        />
      ) : null}
      {options.length === 0 ? null : (
        // One line above the cards that is the search's bar, then its result, so nothing moves when
        // the search ends.
        <div className="flex min-h-7 items-center">
          {busy ? (
            <SearchProgressBar store={draft.searchProgress} />
          ) : (
            <p className="text-sm" data-testid="plan-wizard-best-step">
              {draft.options.best
                ? t("planWizard.target.bestStep", {
                    step: t(`outlook.steps.${draft.options.best}`),
                  })
                : t("planWizard.target.noStep")}
            </p>
          )}
        </div>
      )}
      {options.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("planWizard.target.noTargets")}
        </p>
      ) : (
        // One row of equal cards from 1280px, so the fifth step never sits alone on a second row
        // (LE audit 3, W7).
        <div
          aria-label={t("planWizard.steps.target")}
          className="grid grid-cols-[repeat(auto-fill,minmax(12.5rem,1fr))] gap-2 xl:auto-cols-fr xl:grid-flow-col xl:grid-cols-none"
          data-testid="plan-wizard-target-cards"
          role="radiogroup"
        >
          {options.map(({ target, verdict: current }, at) => {
            const checked = target.step === draft.target
            // Upgrades only raise the ceiling, so a step reachable now stays settled while the
            // search runs; anything else shows its last settled verdict, dimmed, until rechecked.
            const rechecking =
              busy && (draft.settling || current.kind !== "reachableNow")
            return (
              <TargetCard
                buttonRef={(element) => {
                  if (element) cards.current.set(target.step, element)
                  else cards.current.delete(target.step)
                }}
                checked={checked}
                currentKind={current.kind}
                focusable={checked || (draft.target === null && at === 0)}
                key={target.step}
                onKeyDown={(event) => onCardKey(event, at)}
                onSelect={() => choose(target.step)}
                rechecking={rechecking}
                currentPoints={points}
                closersBelow={close?.step === target.step}
                lostBattle={
                  current.kind === "reachableNow"
                    ? draft.lostBattleCost.now
                    : draft.lostBattleCost.upgraded
                }
                price={
                  rechecking
                    ? "searching"
                    : draft.recommendations.status === "unavailable" &&
                        current.kind !== "reachableNow"
                      ? null
                      : targetPrice(
                          "recommendations" in draft.recommendations
                            ? draft.recommendations.recommendations
                            : [],
                          target,
                          syncedCeiling,
                          inputs.nowMs
                        )
                }
                syncedCeiling={syncedCeiling}
                target={target}
                upgradedCeiling={upgradedCeiling}
                verdict={
                  rechecking
                    ? (lastVerdicts.get(target.step) ?? current)
                    : current
                }
              />
            )
          })}
        </div>
      )}
      <CloseTarget close={close} />
      <Disclosure
        preference={ASSUMPTIONS_OPEN}
        summary={assumptionsSummary}
        testId="plan-wizard-run-inputs"
        title={t("planWizard.assumptions.title")}
      >
        <p className="text-sm text-muted-foreground">
          {t("planWizard.runs.description")}
        </p>
        <div className="flex flex-col [&>div]:px-0">
          <RunInputsForm
            event={source.event}
            inputs={{
              loading: false,
              failed: false,
              showPaidOptions: draft.economy.showPaidOptions,
              values: draft.runValues,
              change: draft.changeRun,
            }}
            only={runs}
            runs={source.inputs.resolution}
            touch={isMobile}
          />
        </div>
      </Disclosure>
      <Disclosure
        testId="plan-wizard-potential"
        title={t("planWizard.target.why")}
      >
        <h4 className="font-semibold">{t("laneOverview.potential.title")}</h4>
        <div className="grid min-w-0 gap-4 md:grid-cols-3">
          {inputs.lanes.map(({ laneId, lane }) => (
            <div className="flex min-w-0 flex-col gap-1" key={laneId}>
              <h5 className="text-sm font-medium">{t(`lanes.${laneId}`)}</h5>
              <RosterPotentialMap
                isMobile={isMobile}
                lane={lane}
                view={potentials[laneId]}
              />
            </div>
          ))}
        </div>
      </Disclosure>
    </section>
  )
}

/** The run the target is reached by, one option per plan run with its dates; a run in progress says
 *  it is live (spec: target step leads with the choice). */
function RunPicker({
  runs,
  horizon,
  currentRun,
  datesOf,
  onChoose,
}: {
  runs: readonly LegendaryEventRun[]
  horizon: LegendaryEventRun
  currentRun: LegendaryEventRun | null
  datesOf: (run: LegendaryEventRun) => string
  onChoose: (run: LegendaryEventRun) => void
}) {
  const { t } = useTranslation("legendaryEvents")
  const buttons = useRef(new Map<LegendaryEventRun, HTMLButtonElement>())
  const onKey = (event: KeyboardEvent<HTMLButtonElement>, at: number) => {
    const delta = arrowDelta(event.key)
    if (delta === 0) return
    event.preventDefault()
    const next = runs[(at + delta + runs.length) % runs.length]
    if (next === undefined) return
    onChoose(next)
    buttons.current.get(next)?.focus()
  }
  return (
    <div className="flex flex-col gap-2">
      <div
        aria-label={t("planWizard.target.horizon")}
        className="grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-2"
        data-testid="plan-wizard-horizon"
        role="radiogroup"
      >
        {runs.map((run, at) => {
          const checked = run === horizon
          return (
            <Pressable
              aria-checked={checked}
              ref={(element) => {
                if (element) buttons.current.set(run, element)
                else buttons.current.delete(run)
              }}
              className={cn(
                "flex min-h-11 flex-col items-start rounded-xl border px-3 py-2 text-left",
                checked ? "border-primary bg-primary/10" : ""
              )}
              data-testid={`plan-wizard-horizon-${run}`}
              key={run}
              onClick={() => onChoose(run)}
              onKeyDown={(event) => onKey(event, at)}
              role="radio"
              tabIndex={checked ? 0 : -1}
            >
              <span className="font-medium">
                {t("planWizard.target.horizonRun", { run })}
              </span>
              <span className="text-xs text-muted-foreground">
                {run === currentRun
                  ? t("planWizard.target.horizonLive", { window: datesOf(run) })
                  : datesOf(run)}
              </span>
            </Pressable>
          )
        })}
      </div>
      <p className="text-sm text-muted-foreground">
        {t("planWizard.target.horizonNote")}
      </p>
    </div>
  )
}

/** The step an arrow key moves a radio group's choice by: 1, −1, or 0 for any other key. */
function arrowDelta(key: string): number {
  if (key === "ArrowDown" || key === "ArrowRight") return 1
  if (key === "ArrowUp" || key === "ArrowLeft") return -1
  return 0
}

/** A collapsible panel; with `preference` its open state is remembered per device. */
function Disclosure({
  title,
  summary,
  preference,
  testId,
  children,
}: {
  title: string
  summary?: string
  preference?: StoredPreference
  testId: string
  children: ReactNode
}) {
  const [open, setOpenState] = useState(
    () => preference !== undefined && readPreference(preference) === true
  )
  const toggle = () => {
    setOpenState(!open)
    if (preference) writePreference(preference, !open)
  }
  // The one collapsible section look (audit X2), a level under the step's heading.
  return (
    <CollapsibleSection
      headingLevel="h3"
      onOpenChange={toggle}
      open={open}
      summary={summary}
      summaryTestId={`${testId}-summary`}
      testId={testId}
      title={title}
      toggleTestId={`${testId}-toggle`}
    >
      <div className="flex flex-col gap-3">{children}</div>
    </CollapsibleSection>
  )
}
