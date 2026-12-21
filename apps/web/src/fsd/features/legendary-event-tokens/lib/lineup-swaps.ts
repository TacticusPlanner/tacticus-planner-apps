import {
  derivedTeamCoverage,
  isUnitAllowedOnLane,
  objectivesSatisfied,
  tokenProgressesMission,
  unitDamageShare,
} from "@/entities/legendary-event"
import type {
  LegendaryEventLane,
  LegendaryEventMission,
  LegendaryEventUnit,
} from "@/entities/legendary-event"

/** One member the Missions order plays someone else in place of. */
export interface LineupSwap {
  /** The team member left out. */
  out: string
  /** The owned unit played instead. */
  in: string
}

/** A team lineup after one or more swaps, with the estimate's sure depth for it. */
export interface SwapStep {
  memberIds: readonly string[]
  swaps: readonly LineupSwap[]
  /** Battles 1..sureDepth clear for sure with this lineup (0 when battle 1 doesn't). */
  sureDepth: number
}

/** Mission kinds whose progress depends on the team's members (the rest depend on the battle). */
const MEMBER_MISSION_KINDS: ReadonlySet<string> = new Set([
  "useAbilitiesWithAlliance",
  "defeatWithAlliance",
  "defeatWithDamageType",
  "damageType",
  "winWithoutTrait",
])

/** How many swaps a path holds at most (a team has five members). */
const MAX_SWAPS = 5

/** How many candidates each swap weighs, strongest first, so a large roster stays quick. */
const MAX_CANDIDATES = 24

export interface SwapPathInput {
  lane: Pick<LegendaryEventLane, "allowedUnitsFilter" | "unitsRestrictions">
  /** The catalog's units by id (traits, alliance, damage types). */
  unitsById: ReadonlyMap<string, LegendaryEventUnit>
  /** The owned units that could be swapped in, strongest first. */
  candidateIds: readonly string[]
  /** The estimate's sure depth for a lineup on this lane; null when it can't be estimated. */
  sureDepthOf: (memberIds: readonly string[]) => number | null
}

export interface SwapPathTeam {
  memberIds: readonly string[]
  /** The team's objective indexes: every swap keeps all of them. */
  objectiveIndexes: readonly number[]
}

/** Whether `mission` counts one unit (an alliance or damage type member, a unit without the trait). */
const countsFor = (mission: LegendaryEventMission, unit: LegendaryEventUnit) =>
  tokenProgressesMission(mission, [unit], undefined)

/** Whether `mission` moves further with more counting members (abilities count per member, damage
 *  by the members' share of the damage type), else it is all-or-nothing: one counting member for an
 *  alliance kill mission, every member for a trait-free win. */
const isPerMember = (mission: LegendaryEventMission) =>
  mission.kind === "useAbilitiesWithAlliance" || mission.kind === "damageType"

/**
 * The swaps that move `mission` further for one team (spec: Missions order swaps), one per step:
 * each step plays an owned unit that counts for the mission in place of a member that doesn't,
 * picking the pair that keeps the estimate's sure depth highest. Every swapped-in unit is allowed on
 * the lane and meets every objective the team plays, so the team still clears the same cells. The
 * path stops once more swaps can't move the mission (one counting member for an alliance or damage
 * type kill mission, every member counting for ability uses or damage of a type, no member with
 * the trait for a trait-free win) or nothing is left to swap. Which
 * step a battle may use depends on its sure depth, read by the caller. Empty for a mission the
 * members don't affect, or one the team already moves as far as swaps could.
 */
export function missionSwapPath(
  input: SwapPathInput,
  team: SwapPathTeam,
  mission: LegendaryEventMission
): SwapStep[] {
  if (!MEMBER_MISSION_KINDS.has(mission.kind)) return []
  const counts = (id: string) => {
    const unit = input.unitsById.get(id)
    return unit !== undefined && countsFor(mission, unit)
  }
  const done = (memberIds: readonly string[]) => {
    const counting = memberIds.filter(counts).length
    return isPerMember(mission) || mission.kind === "winWithoutTrait"
      ? counting === memberIds.length
      : counting > 0
  }
  if (done(team.memberIds)) return []

  const candidates = swapCandidates(input, team, mission)
  // On a sure depth tie, a damage mission takes the unit dealing more of its type.
  const { damageType } = mission
  const weight = (id: string) => {
    const unit = input.unitsById.get(id)
    return mission.kind === "damageType" && damageType !== null && unit
      ? unitDamageShare(unit, damageType)
      : 0
  }
  const path: SwapStep[] = []
  let step: SwapStep = { memberIds: team.memberIds, swaps: [], sureDepth: 0 }
  while (path.length < MAX_SWAPS && !done(step.memberIds)) {
    const next = bestSwap(
      step,
      candidates,
      { counts, weight },
      input.sureDepthOf
    )
    if (!next) break
    step = next
    path.push(step)
  }
  return path
}

/** The owned units that count for `mission` and could replace a member: allowed on the lane and
 *  meeting every objective the team plays, strongest first. */
function swapCandidates(
  input: SwapPathInput,
  team: SwapPathTeam,
  mission: LegendaryEventMission
): string[] {
  const objectives = derivedTeamCoverage(team.memberIds, input.lane, [
    ...input.unitsById.values(),
  ]).filter((index) => team.objectiveIndexes.includes(index))
  return input.candidateIds
    .filter((id) => {
      const unit = input.unitsById.get(id)
      if (!unit || !countsFor(mission, unit)) return false
      if (!isUnitAllowedOnLane(unit, input.lane)) return false
      const satisfied = new Set(objectivesSatisfied(unit, input.lane))
      return objectives.every((index) => satisfied.has(index))
    })
    .slice(0, MAX_CANDIDATES)
}

/** Whether a swap keeps a higher sure depth than `best`, or the same with a heavier candidate. */
const beats = (
  swap: { sureDepth: number; weight: number },
  best: { sureDepth: number; weight: number } | null
) =>
  !best ||
  swap.sureDepth > best.sureDepth ||
  (swap.sureDepth === best.sureDepth && swap.weight > best.weight)

/** One more swap: a candidate for a member that doesn't count, the pair keeping the sure depth
 *  highest (then the candidate weighing most); null when no pair can be estimated. */
function bestSwap(
  from: SwapStep,
  candidates: readonly string[],
  units: {
    counts: (id: string) => boolean
    weight: (id: string) => number
  },
  sureDepthOf: SwapPathInput["sureDepthOf"]
): SwapStep | null {
  let best: (SwapStep & { weight: number }) | null = null
  for (const [position, out] of from.memberIds.entries()) {
    if (units.counts(out)) continue
    for (const id of candidates) {
      if (from.memberIds.includes(id)) continue
      const memberIds = from.memberIds.with(position, id)
      const sureDepth = sureDepthOf(memberIds)
      if (sureDepth === null) continue
      const weight = units.weight(id)
      if (beats({ sureDepth, weight }, best))
        best = {
          memberIds,
          swaps: [...from.swaps, { out, in: id }],
          sureDepth,
          weight,
        }
    }
  }
  return best
    ? {
        memberIds: best.memberIds,
        swaps: best.swaps,
        sureDepth: best.sureDepth,
      }
    : null
}
