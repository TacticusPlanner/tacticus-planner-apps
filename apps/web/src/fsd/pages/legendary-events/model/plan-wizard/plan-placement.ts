import { deadlineFit } from "@/features/goal-planning"
import type {
  DeadlineGoalFit,
  GoalPlacementEstimates,
  PlacedOutcome,
  PlacedUnitGoals,
} from "@/features/goal-planning"
import type { ProjectDeadline, ProjectSummary } from "@/entities/project"

import { chainGoalSpecs } from "./plan-create"
import type { CreateAction } from "./plan-create"
import type { UnitGoalChain } from "./plan-draft"

/** Where the plan's goals go among the account's goals: farmed before them, or after. */
export type GoalPlacement = "first" | "after"

type Estimates = NonNullable<GoalPlacementEstimates["first"]>

/** When a set of goals is all done: the last date, null when nothing is left to farm, how many
 *  goals have no date, and how many of those only lack orbs. */
export interface PlanFinish {
  date: string | null
  undated: number
  needOrbs: number
}

/** Another Legendary Event plan that loses time when this one goes first. */
export interface MovedPlan {
  projectId: string
  name: string
  eventId: string
  run: number
  /** When it is all done, with After and with First. */
  from: string
  to: string
  /** Whether it is still done before its run, First makes it late, or it already was. */
  late: "no" | "now" | "already"
  /** How many of its goals are done before its run, with After and with First. */
  inTime: { from: number; to: number; of: number }
  /** When its run starts, and whether that date is a guess. */
  startMs: number
  guessed: boolean
}

/** The plan's goals by unit, in the order they were ticked: the order First farms them in. */
export function placedUnits(
  chains: readonly UnitGoalChain[]
): PlacedUnitGoals[] {
  return chains.map((chain) => ({
    entityType: "Character",
    entityId: chain.unitId,
    existingGoalIds: chain.plannedGoalIds,
    newGoals: chain.alreadyPlanned ? [] : chainGoalSpecs(chain),
  }))
}

type DatedOutcome = Extract<PlacedOutcome, { days: number }>

const isDated = (outcome: PlacedOutcome): outcome is DatedOutcome =>
  outcome.status !== "Blocked" && outcome.status !== "NeedsOrbs"

/** When the last of `goalIds` is done. A goal without an outcome has nothing left to farm. */
export function finishOf(
  goalIds: readonly string[],
  estimates: Estimates
): PlanFinish {
  let date: string | null = null
  let undated = 0
  let needOrbs = 0
  for (const goalId of goalIds) {
    const outcome = estimates.get(goalId)
    if (!outcome) continue
    if (outcome.status === "NeedsOrbs") needOrbs += 1
    if (!isDated(outcome)) undated += 1
    else if (date === null || outcome.date > date) date = outcome.date
  }
  return { date, undated, needOrbs }
}

/**
 * The other active Legendary Event plans First delays (After changes none of them): all done later, or
 * fewer goals done before their run, by the date they move to. A plan whose run started or has no date
 * is left out, and so are a plan's paused goals: nothing is farmed for them either way.
 */
export function movedPlans({
  projects,
  deadlines,
  estimates,
  ownProjectId,
}: {
  projects: readonly ProjectSummary[]
  deadlines: ReadonlyMap<string, ProjectDeadline>
  estimates: {
    first: Estimates
    after: Estimates
    pausedGoalIds: ReadonlySet<string>
  }
  /** The project this plan's goals go to. */
  ownProjectId: string | null
}): MovedPlan[] {
  return projects
    .flatMap((project): MovedPlan[] => {
      const deadline = deadlines.get(project.projectId)
      if (
        project.projectId === ownProjectId ||
        project.status !== "Active" ||
        project.target?.kind !== "legendaryEvent" ||
        deadline?.status !== "ready" ||
        deadline.ended
      ) {
        return []
      }
      const goalIds = project.goalIds.filter(
        (goalId) => !estimates.pausedGoalIds.has(goalId)
      )
      const from = finishOf(goalIds, estimates.after).date
      const to = finishOf(goalIds, estimates.first).date
      if (from === null || to === null) return []
      const isInTime = (date: string) =>
        deadlineFit(date, deadline)?.fits === true
      const countInTime = (placed: Estimates) =>
        goalIds.filter((goalId) => {
          const outcome = placed.get(goalId)
          return !outcome || (isDated(outcome) && isInTime(outcome.date))
        }).length
      const inTime = {
        from: countInTime(estimates.after),
        to: countInTime(estimates.first),
        of: goalIds.length,
      }
      if (to <= from && inTime.to >= inTime.from) return []
      return [
        {
          projectId: project.projectId,
          name: project.name,
          eventId: project.target.eventId,
          run: deadline.run,
          from,
          to,
          late: isInTime(to) ? "no" : isInTime(from) ? "now" : "already",
          inTime,
          startMs: deadline.deadlineMs,
          guessed: deadline.estimated,
        },
      ]
    })
    .toSorted((a, b) => a.to.localeCompare(b.to))
}

/** How well a finish suits the run: in time, during it, or too late. */
const lateness = (fit: DeadlineGoalFit) =>
  fit.fits ? 0 : fit.duringEvent ? 1 : 2

/** The placement picked until the player picks one: First when the plan adds goals, After leaves them
 *  late for the run and First does better. Goals that all exist already keep the order the player
 *  gave them, so the wizard's dates are those of the Goals page. */
export function defaultPlacement(
  first: DeadlineGoalFit | null,
  after: DeadlineGoalFit | null,
  addsGoals: boolean
): GoalPlacement {
  return addsGoals && first && after && lateness(first) < lateness(after)
    ? "first"
    : "after"
}

/** Whether the two placements differ for the player: without other goals to farm they don't, and
 *  Review then only says when the goals are ready. */
export const placementMatters = (
  first: PlanFinish,
  after: PlanFinish,
  moved: readonly MovedPlan[]
): boolean =>
  first.date !== after.date ||
  first.undated !== after.undated ||
  moved.length > 0

/** What Create made, for the finish screen. */
export interface CreatedPlan {
  /** What the Create button did, for the screen's heading. */
  action: CreateAction
  goals: number
  /** Goals that already existed, added to the project. */
  existingGoals: number
  teams: number
  /** Where the goals went among the player's goals; null without goals. */
  placement: GoalPlacement | null
  /** The unit whose goals come first, when they are farmed first. */
  startWith: string | null
  /** When the goals are all ready, where known. */
  readyDate: string | null
  /** How many goals have no date, so "all ready by" would not be true. */
  undated: number
  projectId: string | null
}
