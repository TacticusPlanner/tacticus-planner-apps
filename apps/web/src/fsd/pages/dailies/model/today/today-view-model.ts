import type { ComponentProps } from "react"
import type { BattleId } from "@workspace/game-domain"

import {
  buildOnslaughtRuns,
  isLocationVisible,
  orderCombinedEntries,
  selectTodayRaids,
  todayEnergyUsage,
} from "@/features/daily-raids"
import type {
  DailyRaidBattleResource,
  DailyRaidResourceProgress,
  DailyRaidsReadyViewModel,
  RaidSchedule,
  TodayEnergyUsage,
} from "@/features/daily-raids"

export const BONUS_LIMIT = 3
/** How many more bonus entries each Show more reveals. */
export const BONUS_STEP = 10

type TodayRaidsSelection = ReturnType<typeof selectTodayRaids>
type RaidEntry = TodayRaidsSelection["planEntries"][number]

export type TodayView = {
  selection: TodayRaidsSelection
  /** Bonus entries to render: every entry at the limit, otherwise the first `bonusShownCount`. */
  bonusShown: RaidEntry[]
  /** Below the limit, how many entries the next Show more reveals (at most 10); 0 when none are left. */
  bonusMoreCount: number
  /** Below the limit, more than the top 3 are shown, so Show less applies. */
  bonusCanShowLess: boolean
  scheduleProps: Omit<ComponentProps<typeof RaidSchedule>, "entries" | "testId">
  /** Location rows the plan card shows (a node with no real attempts left is not shown). */
  planNodeCount: number
  /** The plan raids on some day, so an empty Today is done (or filtered), not without needs. */
  hasPlannedRaids: boolean
  attempts: { rows: number; total: number }
  planResourceByBattle: ReadonlyMap<BattleId, DailyRaidBattleResource>
  onslaughtRuns: ReturnType<typeof buildOnslaughtRuns>
  /** Today's whole Onslaught tokens: a token is spent whole, so the expected runs round up. */
  onslaughtTokens: number
  /** Real energy spent today, of the daily energy; the percentage is not capped at 100. Home's
   *  raids card reads the same `todayEnergyUsage`. */
  energy: TodayEnergyUsage
}

/**
 * Everything Today shows, derived once from the ready raids so the cards and the glance tiles can't
 * disagree. Moved verbatim from the former `TodaySchedule`.
 */
export function buildTodayView(
  raids: DailyRaidsReadyViewModel,
  { bonusShownCount = BONUS_LIMIT }: { bonusShownCount?: number } = {}
): TodayView {
  // Exhausted bonus locations are dropped before slicing to BONUS_LIMIT — otherwise an actionable
  // entry past the limit can become unreachable if the first few entries all happen to be exhausted.
  // Once today's real energy spend reaches the daily limit, the plan is dropped and Bonus Raids is
  // the only raids list, shown in full.
  // Combine goals: one combined list, ordered by each resource's pooled urgency before Bonus Raids
  // is cut to its top entries, so the top entries are the slowest resources across every goal.
  const combined = raids.combineGoals ?? false
  const ordered = (entries: RaidEntry[]) =>
    combined
      ? orderCombinedEntries(
          entries,
          raids.resourceUrgencyByResource ?? new Map(),
          raids.locationsByBattleId
        )
      : entries
  const selection = selectTodayRaids({
    todayEntries: ordered(raids.today.entries),
    bonusEntries: ordered(raids.bonus.entries),
    raidsLeftTodayEntries: ordered(raids.raidsLeftToday.entries),
    attemptsLeftByBattle: raids.attemptsLeftByBattle,
    dailyEnergy: raids.dailyEnergy,
    realEnergyUsedToday: raids.realEnergyUsedToday,
  })
  const overLimit = selection.energyLimitReached
  const bonusShown = overLimit
    ? selection.bonusEntries
    : selection.bonusEntries.slice(0, Math.max(bonusShownCount, BONUS_LIMIT))

  // Passed as one combined map alongside the combined entries below — only Raids Plan's own
  // (unaffected) material-emphasis rendering ever reads this for its per-node fully-raided chip;
  // the "location" emphasis path used here relies on `attemptsLeftByBattle` instead.
  const combinedAttemptsUsedByBattle = new Map(raids.today.attemptsUsedByBattle)
  for (const [battleId, used] of raids.bonus.attemptsUsedByBattle) {
    combinedAttemptsUsedByBattle.set(
      battleId,
      (combinedAttemptsUsedByBattle.get(battleId) ?? 0) + used
    )
  }

  // Today's Attempts is account-wide, so most locations there sit outside this project's plan. Where
  // this project's schedule/Bonus Raids do name a node, that entry wins — the resource the player is
  // actually farming beats the node's generic drop — and the first plan entry per node wins, as
  // before. Every other node falls back to the catalog's own node → drop index so it still gets an
  // icon (tacticus-planner-apps#121); the fallback is read per row rather than merged in here, so
  // the catalog-wide index is never copied on a render.
  const planResourceByBattle = new Map<BattleId, DailyRaidBattleResource>()
  for (const entry of [...raids.today.entries, ...raids.bonus.entries]) {
    if (planResourceByBattle.has(entry.battleId)) continue
    const visual = raids.resourceVisuals.get(entry.resourceId)
    if (!visual) continue
    planResourceByBattle.set(entry.battleId, {
      resourceId: entry.resourceId,
      label: raids.resourceLabels.get(entry.resourceId) ?? entry.resourceId,
      visual,
    })
  }

  // Today's share of the account's Onslaught tokens, already split across goals in priority order by
  // the same run the Schedule's day cards read.
  const onslaughtRuns = buildOnslaughtRuns(raids.today, raids)
  const onslaughtRunsTotal = onslaughtRuns.reduce(
    (sum, run) => sum + run.runs,
    0
  )

  const visibleRows = (entries: readonly RaidEntry[]) =>
    entries.filter((entry) =>
      isLocationVisible(entry, raids.attemptsLeftByBattle)
    ).length

  return {
    selection,
    bonusShown,
    bonusMoreCount: overLimit
      ? 0
      : Math.min(BONUS_STEP, selection.bonusEntries.length - bonusShown.length),
    bonusCanShowLess: !overLimit && bonusShown.length > BONUS_LIMIT,
    scheduleProps: {
      attemptsLeftByBattle: raids.attemptsLeftByBattle,
      attemptsUsedByBattle: combinedAttemptsUsedByBattle,
      emphasis: "location",
      grouping: combined ? "combined" : "goal",
      goalsById: raids.goalsById,
      locationsByBattleId: raids.locationsByBattleId,
      resourceLabels: raids.resourceLabels,
      // Combined cards show the have/need over every goal, keyed by resource alone.
      resourceProgress: combined
        ? raids.resourceTotals
        : (raids.resourceProgressByDay.get(1) ?? new Map()),
      resourceUrgencyByGoalAndResource: raids.resourceUrgencyByGoalAndResource,
      resourceVisuals: raids.resourceVisuals,
      poolsByGoalId: raids.poolsByGoalId,
    },
    planNodeCount: visibleRows(selection.planEntries),
    hasPlannedRaids: raids.planDays.some((day) => day.entries.length > 0),
    attempts: {
      rows: raids.todaysAttempts.length,
      total: raids.todaysAttempts.reduce(
        (sum, attempt) => sum + attempt.attemptsUsed,
        0
      ),
    },
    planResourceByBattle,
    onslaughtRuns,
    onslaughtTokens: Math.ceil(onslaughtRunsTotal),
    energy: todayEnergyUsage(raids),
  }
}

/**
 * How many raids the plan area lists: the plan's, or those of Bonus raids in its place. Undefined
 * while Bonus raids is cut to its top entries there, so nothing calls a part of the list all of it.
 */
export function planAreaRaidCount(view: TodayView): number | undefined {
  if (!view.selection.bonusReplacesPlan) return view.planNodeCount
  return view.bonusMoreCount > 0 ? undefined : view.bonusShown.length
}

/**
 * The have/need a Today's attempts row shows for the resource its node drops: what the player holds
 * against the total every goal in the plan needs, so the figure stays visible after the node's plan
 * card is raided out of Today's plan. `done` once the holding covers the need. Undefined when no goal
 * needs the resource.
 */
export function todaysAttemptProgress(
  raids: Pick<DailyRaidsReadyViewModel, "resourceTotals">,
  resourceId: string | undefined
): (DailyRaidResourceProgress & { done: boolean }) | undefined {
  if (resourceId === undefined) return undefined
  const progress = raids.resourceTotals.get(resourceId)
  if (!progress || progress.target <= 0) return undefined
  return { ...progress, done: progress.owned >= progress.target }
}
