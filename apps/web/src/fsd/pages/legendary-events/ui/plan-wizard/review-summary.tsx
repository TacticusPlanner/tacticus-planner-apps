import { useId, useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  Minus,
  Pencil,
  Plus,
  Swords,
  Target,
  TriangleAlert,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { Pressable } from "@workspace/ui/components/pressable"
import { cn } from "@workspace/ui/lib/utils"

import {
  legendaryEventRunWindow,
  useTeamDisplayName,
} from "@/entities/legendary-event"
import type { AscensionStep } from "@/entities/legendary-event"
import { formatShortDate, numberFormat, useDateLocale } from "@/shared/lib"
import { CompactProgression, EntityIcon, RankBadge } from "@/shared/ui"

import { stepAt } from "../../model/plan-wizard/plan-ceiling"
import { writeCounts } from "../../model/plan-wizard/plan-create"
import type { PlanWrites } from "../../model/plan-wizard/plan-create"
import type { UnitGoalChain } from "../../model/plan-wizard/plan-draft"
import { planSummaryFacts } from "../../model/plan-wizard/plan-summary.model"
import {
  chainChange,
  teamNameSaysLane,
} from "../../model/plan-wizard/review-step.model"
import { runAssumptions } from "../../model/plan-wizard/target-step.model"
import type { PlanDraft } from "../../model/plan-wizard/use-plan-draft"
import { StepIcon, VerdictBadge } from "./step-marks"

/**
 * The plan on one card (spec: review lists every write by name): the target and its verdict, then a
 * line each for the goals, the teams and the run. A line opens to the names behind its count; teams
 * to remove are said on the line itself.
 */
export function ReviewSummary({
  draft,
  writes,
  goalDays,
  countsUndated,
}: {
  draft: PlanDraft
  writes: PlanWrites
  /** Days until the plan's goals are all done, where they are farmed; null while unknown. */
  goalDays: number | null
  /** The points count upgrades whose goals have no date, so they may not be ready for the run. */
  countsUndated: boolean
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const dateLocale = useDateLocale()
  const number = numberFormat(i18n.language)
  const facts = planSummaryFacts(draft)
  const counts = writeCounts(writes)
  const { horizon, inputs, tokenView } = draft
  const start = inputs.runStarts.find((entry) => entry.run === horizon)
  const runWindow = start ? legendaryEventRunWindow(start) : null
  const removed = writes.lanes.reduce(
    (sum, lane) => sum + lane.remove.length,
    0
  )
  const tokens = tokenView.kind === "ready" ? tokenView.plan.tokens.length : 0
  const changedRuns = new Set(writes.runs.map((entry) => entry.run))
  const runLines = runAssumptions(
    inputs.event,
    draft.economy,
    draft.runs.filter((run) => changedRuns.has(run))
  )
  const goalParts = [
    counts.goals > 0
      ? t("planWizard.counts.goals", { count: counts.goals })
      : null,
    counts.existingGoals > 0
      ? t("planWizard.review.alreadyPlanned", { count: counts.existingGoals })
      : null,
  ].filter((part) => part !== null)

  return (
    <div
      className="flex flex-col rounded-xl border bg-card"
      data-testid="plan-wizard-review-summary"
    >
      {facts ? (
        <div className="flex flex-col gap-2 border-b p-3">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="flex min-w-0 items-center gap-2 font-medium">
              <StepIcon step={facts.step} />
              {runWindow && !runWindow.guessed
                ? t("planWizard.review.stepBy", {
                    step: t(`outlook.steps.${facts.step}`),
                    // The last playable day, as the Target step's heading says it.
                    date: formatShortDate(runWindow.endMs - 1, dateLocale),
                  })
                : t(`outlook.steps.${facts.step}`)}
            </p>
            <VerdictBadge checking={facts.checking} verdict={facts.verdict} />
          </div>
          <FinalVerdict
            draft={draft}
            countsUndated={countsUndated}
            toward={facts.kind === "points" ? facts.toward : null}
          />
        </div>
      ) : null}
      <ul className="flex flex-col divide-y">
        <ReviewRow
          figure={
            goalDays === null || goalParts.length === 0
              ? null
              : t("planWizard.review.days", { count: goalDays })
          }
          icon={Target}
          label={
            goalParts.length > 0
              ? goalParts.join(", ")
              : t("planWizard.review.noGoals")
          }
          testId="plan-wizard-review-goals"
        >
          {goalParts.length > 0 ? (
            <GoalLines nameOf={inputs.nameOf} writes={writes} />
          ) : null}
        </ReviewRow>
        <ReviewRow
          alert={
            removed > 0
              ? t("planWizard.review.removesTeams", { count: removed })
              : null
          }
          figure={
            tokens > 0 ? t("planWizard.review.tokens", { count: tokens }) : null
          }
          icon={Swords}
          label={
            counts.teams > 0
              ? t("planWizard.review.teamsInLanes", {
                  teams: t("planWizard.counts.teams", { count: counts.teams }),
                  count: writes.lanes.filter(
                    (lane) => lane.create.length + lane.update.length > 0
                  ).length,
                })
              : t("planWizard.review.noTeams")
          }
          testId="plan-wizard-review-teams"
        >
          {writes.lanes.length > 0 ? (
            <TeamLines draft={draft} writes={writes} />
          ) : null}
        </ReviewRow>
        <ReviewRow
          figure={t("planWizard.target.points", {
            points: number.format(draft.evaluation.ceiling ?? 0),
          })}
          icon={CalendarDays}
          label={
            runLines.length > 0
              ? t("planWizard.review.runWithInputs", { run: horizon })
              : t("tokenPlan.forecast.run", { run: horizon })
          }
          testId="plan-wizard-review-runs"
        >
          {runLines.length > 0
            ? runLines.map((entry) => (
                <li key={entry.run}>
                  {[
                    t("planWizard.assumptions.run", {
                      run: entry.run,
                      missions: number.format(entry.missions),
                      of: number.format(entry.of),
                    }),
                    ...(entry.bundle
                      ? [t("planWizard.assumptions.bundle")]
                      : []),
                  ].join(" · ")}
                </li>
              ))
            : null}
        </ReviewRow>
      </ul>
    </div>
  )
}

/** Whether the plan reaches its target, and what the event page says until its upgrades are done. */
function FinalVerdict({
  draft,
  countsUndated,
  toward,
}: {
  draft: PlanDraft
  countsUndated: boolean
  /** The next step the upgrades go toward, when the target needs none, and how short they leave it. */
  toward: { step: AscensionStep; short: number } | null
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const { chosenTarget, evaluation } = draft
  if (chosenTarget?.kind !== "points") return null
  const ceiling = evaluation.ceiling ?? 0
  // The plan's points with today's roster (the event page's figure until the upgrades are done).
  const base = draft.baseCeiling ?? ceiling
  const upgradesCounted = ceiling > base
  const todayStep = stepAt(draft.targets, base)
  const spare = ceiling - chosenTarget.points
  return (
    <div
      className="flex flex-col gap-1 text-sm"
      data-testid="plan-wizard-final"
    >
      <p data-testid="plan-wizard-final-verdict">
        {spare < 0
          ? t("planWizard.review.finalShort", { points: number.format(-spare) })
          : t(
              upgradesCounted
                ? "planWizard.review.finalOnceDone"
                : "planWizard.review.final",
              { points: number.format(spare) }
            )}
        {toward
          ? ` · ${t(
              toward.short > 0
                ? "planWizard.summary.shortOf"
                : "planWizard.summary.reachesToo",
              {
                step: t(`outlook.steps.${toward.step}`),
                points: number.format(toward.short),
              }
            )}`
          : null}
      </p>
      {upgradesCounted && countsUndated ? (
        <p
          className="flex items-start gap-1.5 text-warning-foreground"
          data-testid="plan-wizard-final-undated"
        >
          <TriangleAlert aria-hidden="true" className="size-icon shrink-0" />
          <span>
            {t("planWizard.review.undatedUpgrades", { run: draft.horizon })}
          </span>
        </p>
      ) : null}
      {upgradesCounted ? (
        // The event page shows today's roster until the counted upgrades are done, so this is what it
        // says right after Create (LE audit 4, N2).
        <p
          className="text-muted-foreground"
          data-testid="plan-wizard-final-today"
        >
          {todayStep === null
            ? t("planWizard.review.todayNone", { points: number.format(base) })
            : t("planWizard.review.today", {
                step: t(`outlook.steps.${todayStep}`),
                points: number.format(base),
              })}
        </p>
      ) : null}
    </div>
  )
}

/** One count of the plan; with names behind it, the line opens to them. */
function ReviewRow({
  icon: Icon,
  label,
  figure,
  alert = null,
  testId,
  children,
}: {
  icon: LucideIcon
  label: string
  figure: string | null
  /** What the line must not hide (teams to remove). */
  alert?: string | null
  testId: string
  /** The names; null when there are none to show. */
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const bodyId = useId()
  const line = (
    <>
      <Icon
        aria-hidden="true"
        className="size-icon shrink-0 text-muted-foreground"
      />
      <span className="flex min-w-0 flex-1 flex-col">
        {label}
        {alert === null ? null : (
          <span className="text-destructive">{alert}</span>
        )}
      </span>
      {figure === null ? null : (
        <span className="shrink-0 text-muted-foreground tabular-nums">
          {figure}
        </span>
      )}
    </>
  )
  const lineClass =
    "flex min-h-11 w-full min-w-0 items-center gap-2 px-3 py-2 text-left text-sm"
  if (children === null) {
    return (
      <li className={lineClass} data-testid={testId}>
        {line}
        <span aria-hidden="true" className="size-icon shrink-0" />
      </li>
    )
  }
  return (
    <li data-testid={testId}>
      <Pressable
        aria-controls={bodyId}
        aria-expanded={open}
        className={lineClass}
        onClick={() => setOpen(!open)}
      >
        {line}
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-icon shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180"
          )}
        />
      </Pressable>
      <ul
        className="flex flex-col gap-2 px-3 pt-1 pb-3 text-sm"
        hidden={!open}
        id={bodyId}
      >
        {children}
      </ul>
    </li>
  )
}

function GoalLines({
  writes,
  nameOf,
}: {
  writes: PlanWrites
  nameOf: (unitId: string) => string
}) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <>
      {writes.goals.map((chain) => (
        <li
          className="flex items-center gap-2"
          data-testid="plan-wizard-review-goal"
          key={chain.unitId}
        >
          <EntityIcon
            alt=""
            className="shrink-0 rounded-full"
            size="portrait-sm"
            src={characterIcon(chain.unitId as UnitId)}
          />
          <span className="flex min-w-0 flex-col">
            <span className="font-medium">{nameOf(chain.unitId)}</span>
            <ChainChangeLine chain={chain} />
          </span>
        </li>
      ))}
      {writes.existingGoals.length > 0 ? (
        <li
          className="flex flex-col gap-1.5 text-muted-foreground"
          data-testid="plan-wizard-review-existing-goals"
        >
          {t("planWizard.review.existingGoals")}
          <span className="flex flex-wrap gap-x-3 gap-y-1 text-foreground">
            {writes.existingGoals.map(({ unitId }) => (
              <span className="inline-flex items-center gap-1.5" key={unitId}>
                <EntityIcon
                  alt=""
                  className="rounded-full"
                  size="icon"
                  src={characterIcon(unitId as UnitId)}
                />
                {nameOf(unitId)}
              </span>
            ))}
          </span>
        </li>
      ) : null}
    </>
  )
}

/** The unit's goals as where it is now and where it ends: "Diamond I → Diamond III". */
function ChainChangeLine({ chain }: { chain: UnitGoalChain }) {
  const { t } = useTranslation("legendaryEvents")
  const { unlocks, stars, rank } = chainChange(chain)
  const arrow = (
    <ArrowRight
      aria-hidden="true"
      className="size-icon-sm shrink-0 text-muted-foreground"
    />
  )
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {unlocks ? <span>{t("planWizard.review.unlock")}</span> : null}
      {stars ? (
        <span className="inline-flex flex-wrap items-center gap-1">
          {stars.from ? <CompactProgression value={stars.from} /> : null}
          {arrow}
          <CompactProgression value={stars.to} />
        </span>
      ) : null}
      {rank ? (
        <span className="inline-flex flex-wrap items-center gap-1">
          {rank.from ? <RankBadge rank={rank.from} /> : null}
          {arrow}
          <RankBadge rank={rank.to} />
        </span>
      ) : null}
    </span>
  )
}

const TEAM_LINE = {
  removeTeam: { icon: Minus, testId: "plan-wizard-review-remove" },
  updateTeam: { icon: Pencil, testId: "plan-wizard-review-update" },
  createTeam: { icon: Plus, testId: "plan-wizard-review-create" },
} as const

function TeamLines({
  draft,
  writes,
}: {
  draft: PlanDraft
  writes: PlanWrites
}) {
  const { t } = useTranslation("legendaryEvents")
  const displayName = useTeamDisplayName()
  // The name the Teams step showed, so a lane-default name ("alpha") reads as its objectives.
  const storedName = (teamId: string) => {
    const removed = draft.removedTeams.get(teamId)
    if (removed) return removed.name
    const team = draft.inputs.plan.teams.find((entry) => entry.id === teamId)
    return team
      ? displayName(
          team,
          draft.inputs.event[team.laneId],
          draft.inputs.plan.teams
        )
      : ""
  }
  return writes.lanes.flatMap((lane) => {
    const laneName = t(`lanes.${lane.laneId}`)
    const line = (kind: keyof typeof TEAM_LINE, key: string, name: string) => {
      const { icon: Icon, testId } = TEAM_LINE[kind]
      return (
        <li
          className={cn(
            "flex items-start gap-1.5",
            kind === "removeTeam" && "text-destructive"
          )}
          data-testid={testId}
          key={`${kind}:${key}`}
        >
          <Icon aria-hidden="true" className="size-icon shrink-0" />
          <span>
            {/* A lane-default name already starts with its lane: no "in Alpha" after it (LE audit 2,
                W6). */}
            {teamNameSaysLane(name, laneName)
              ? t(`planWizard.review.${kind}Named`, { name })
              : t(`planWizard.review.${kind}`, { name, lane: laneName })}
          </span>
        </li>
      )
    }
    return [
      ...lane.remove.map((id) => line("removeTeam", id, storedName(id))),
      ...lane.update.map((team) =>
        line("updateTeam", team.key, draft.teamName(team.key))
      ),
      ...lane.create.map((team) =>
        line("createTeam", team.key, draft.teamName(team.key))
      ),
    ]
  })
}
