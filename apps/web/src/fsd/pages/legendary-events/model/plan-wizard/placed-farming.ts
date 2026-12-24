import { isDatedOutcome, placedGoalIds } from "@/features/goal-planning"
import type { GoalPlacementEstimates } from "@/features/goal-planning"

import { chainGoalSpecs } from "./plan-create"
import type { UnitGoalChain } from "./plan-draft"
import { placedUnits } from "./plan-placement"
import { farmingDayOf, firstRunFor, readyMsOn } from "./plan-upgrades"
import type { RunStart, UpgradeFarming, UpgradePart } from "./plan-upgrades"
import { required } from "@/shared/lib"

/** The plan's goals as the Goals page's engine placed them among the player's other goals. */
export interface PlacedGoals {
  estimates: NonNullable<GoalPlacementEstimates["first"]>
  /** The goals the estimates were worked out with. */
  goalIds: ReadonlySet<string>
}

const GOAL_TYPE = {
  unlock: "Unlock",
  ascension: "Ascension",
  rank: "Rank",
} as const

/** The goal that covers each of a unit's selected steps, in order: an existing one, else the one
 *  Create makes. */
function stepGoalIds(chain: UnitGoalChain): string[] {
  const specs = chain.alreadyPlanned ? [] : chainGoalSpecs(chain)
  const createdIds = placedGoalIds(
    placedUnits([{ ...chain, plannedGoalIds: [] }])
  )
  return [
    ...chain.plannedStepGoalIds,
    ...chain.steps.map((step) => {
      const at = specs.findIndex(
        (spec) => spec.goalType === GOAL_TYPE[step.kind]
      )
      return required(createdIds[at], `the ${step.kind} step's goal`)
    }),
  ]
}

/**
 * The selected upgrades with the ready date and energy their goals have on the Goals page, the player's
 * other goals counted (spec: ready dates follow the Goals page). `farming` is each upgrade's own
 * estimate: it stays for the points while a goal has no date, and for the energy of a goal several
 * upgrades share. A goal that goes further than an upgrade is farmed as a whole, so its date holds.
 */
export function placedFarming({
  upgrades,
  farming,
  chains,
  placed,
  nowMs,
  runStarts,
}: {
  upgrades: readonly UpgradePart[]
  farming: readonly UpgradeFarming[]
  chains: readonly UnitGoalChain[]
  /** Null while the first estimates are worked out. */
  placed: PlacedGoals | null
  nowMs: number
  runStarts: readonly RunStart[]
}): UpgradeFarming[] {
  const goalIdsLeft = new Map(
    chains.map((chain) => [chain.unitId, stepGoalIds(chain)])
  )
  const goalIdsOf = upgrades.map(({ unitId, steps }) => [
    ...new Set(goalIdsLeft.get(unitId)?.splice(0, steps.length)),
  ])
  const uses = new Map<string, number>()
  for (const goalId of goalIdsOf.flat()) {
    uses.set(goalId, (uses.get(goalId) ?? 0) + 1)
  }
  // A unit's later upgrade is never ready before its earlier one, nor dated without it.
  const latest = new Map<string, Pick<UpgradeFarming, "days" | "undated">>()
  return farming.map((own, index) => {
    const upgrade = upgrades[index]
    if (!upgrade) return own
    const goalIds = goalIdsOf[index] ?? []
    const { days, undated, energy, scarcest } = placedGoals(
      goalIds,
      placed,
      nowMs
    )
    const earlier = latest.get(upgrade.unitId)
    const reached = {
      days: Math.max(days, earlier?.days ?? 0),
      undated: earlier?.undated ?? undated,
    }
    latest.set(upgrade.unitId, reached)
    if (reached.undated) return { ...own, undated: reached.undated }
    const readyMs = readyMsOn(reached.days, nowMs)
    const shared = goalIds.some((goalId) => (uses.get(goalId) ?? 0) > 1)
    return {
      ...(shared ? own : { energy, scarcest }),
      days: reached.days,
      readyMs,
      firstRun: firstRunFor(readyMs, runStarts),
    }
  })
}

/** What the goals take together; a goal without an outcome has nothing left to farm. */
function placedGoals(
  goalIds: readonly string[],
  placed: PlacedGoals | null,
  nowMs: number
): Pick<UpgradeFarming, "days" | "energy" | "scarcest" | "undated"> {
  const total: ReturnType<typeof placedGoals> = {
    days: 0,
    energy: 0,
    scarcest: null,
  }
  let most = 0
  for (const goalId of goalIds) {
    if (!placed?.goalIds.has(goalId)) return { ...total, undated: "pending" }
    const outcome = placed.estimates.get(goalId)
    if (!outcome) continue
    if (outcome.status === "NeedsOrbs") {
      total.undated ??= "needsOrbs"
      continue
    }
    if (!isDatedOutcome(outcome)) {
      total.undated = "blocked"
      continue
    }
    // Counted from its date: the dates move on at midnight, the wizard's `nowMs` doesn't.
    const days = outcome.days > 0 ? farmingDayOf(outcome.date, nowMs) : 0
    total.days = Math.max(total.days, days)
    total.energy += outcome.energyTotal
    if (outcome.scarcest && outcome.energyTotal > most) {
      most = outcome.energyTotal
      total.scarcest = outcome.scarcest
    }
  }
  return total
}
