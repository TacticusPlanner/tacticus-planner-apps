import {
  maxReleasedRankForProgression,
  rankIndex,
  rankOrder,
} from "@workspace/game-domain"
import type { Progression, Rank } from "@workspace/game-domain"

import type { QuestBattle } from "./quest-battles"
import type { QuestBattleEstimate } from "./quest-estimates"
import type { QuestBattlePlan, QuestPlanner } from "./quest-plan"
import type { QuestRosterUnit } from "./quest-team"
import { questTierCap } from "./quest-tier-cap"

/** One rank-up that makes the roster clear more battles (spec: quest-event-prep). */
export type QuestRankUp = {
  unitId: string
  /** The unit's synced rank and progression (the chain's start). */
  from: QuestRosterUnit
  /** The lowest rank that clears every battle in `battles`. */
  rank: Rank
  /** The battles that clear only after the rank-up, in battle order. */
  battles: number[]
  /** The points those clears add (full medals and Lightning Victory, with the objectives kept). */
  points: number
}

/** The points of the estimate's first clearing team, or null when neither team clears. */
export function clearPoints(
  estimate: QuestBattleEstimate | null | undefined
): number | null {
  if (estimate?.kind !== "ready") return null
  if (estimate.first.clears) return estimate.first.points
  return estimate.second?.clears ? estimate.second.points : null
}

/** The highest rank the unit's current rarity allows: the prep list ranks up, never ascends. */
const topRank = (progression: Progression) =>
  maxReleasedRankForProgression(progression)

/**
 * The rank-ups worth doing before the quest (Severyn, Dec 9 2026: rank upgrades only): for each
 * synced unit of an allowed faction (the featured hero is a loaner), the battles that no team clears
 * now but would clear with the unit ranked up, up to the lowest of its rarity's top rank and the
 * tier's cap rank. A rank-up helps only tiers whose cap rank is above the unit's rank, so in practice
 * the Legendary and Mythic tiers. Each unit is listed once, at the lowest rank that clears all those
 * battles, most points first (then most battles, then fewest ranks). Battles without an estimate
 * are left out.
 */
export function questRankUps(input: {
  battles: readonly QuestBattle[]
  units: readonly QuestRosterUnit[]
  /** The current plan per battle number. */
  plans: ReadonlyMap<number, QuestBattlePlan>
  planner: QuestPlanner
  /** The faction of a roster unit, or undefined when the catalog lacks it. */
  factionOf: (unitId: string) => string | undefined
  allowedFactionIds: readonly string[]
  featuredId: string
}): QuestRankUp[] {
  const open = input.battles.filter((battle) => {
    const estimate = input.plans.get(battle.number)?.estimate
    return estimate?.kind === "ready" && clearPoints(estimate) === null
  })
  if (open.length === 0) return []

  const rankUps: QuestRankUp[] = []
  for (const unit of input.units) {
    if (unit.unitId === input.featuredId) continue
    const faction = input.factionOf(unit.unitId)
    if (!faction || !input.allowedFactionIds.includes(faction)) continue
    const top = topRank(unit.progressionIndex)
    const targetOf = (battle: QuestBattle) => {
      const cap = questTierCap(battle.tier, undefined).rank
      return rankIndex(cap) < rankIndex(top) ? cap : top
    }
    const helped = open.filter(
      (battle) => rankIndex(targetOf(battle)) > rankIndex(unit.rank)
    )
    if (helped.length === 0) continue

    const clearsAt = (rank: Rank) =>
      helped.flatMap((battle) => {
        const capped =
          rankIndex(rank) > rankIndex(targetOf(battle))
            ? targetOf(battle)
            : rank
        const plan = input.planner(battle, {
          unitId: unit.unitId,
          rank: capped,
        })
        const points = clearPoints(plan.estimate)
        return points === null ? [] : [{ number: battle.number, points }]
      })

    const highest = helped.reduce(
      (best, battle) =>
        rankIndex(targetOf(battle)) > rankIndex(best) ? targetOf(battle) : best,
      unit.rank
    )
    const most = clearsAt(highest)
    if (most.length === 0) continue
    // The lowest rank that clears as many battles as the highest one.
    let rank = highest
    let clears = most
    for (const step of rankOrder.slice(
      rankIndex(unit.rank) + 1,
      rankIndex(highest)
    )) {
      const at = clearsAt(step)
      if (at.length >= most.length) {
        rank = step
        clears = at
        break
      }
    }
    rankUps.push({
      unitId: unit.unitId,
      from: unit,
      rank,
      battles: clears.map((clear) => clear.number),
      points: clears.reduce((sum, clear) => sum + clear.points, 0),
    })
  }
  const steps = (rankUp: QuestRankUp) =>
    rankIndex(rankUp.rank) - rankIndex(rankUp.from.rank)
  return rankUps.toSorted((a, b) => {
    if (a.points !== b.points) return b.points - a.points
    if (a.battles.length !== b.battles.length)
      return b.battles.length - a.battles.length
    if (steps(a) !== steps(b)) return steps(a) - steps(b)
    return a.unitId < b.unitId ? -1 : 1
  })
}
