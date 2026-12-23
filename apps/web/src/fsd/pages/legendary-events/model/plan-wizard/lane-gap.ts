import {
  MIN_TEAM_MEMBERS,
  teamClearEstimate,
  unitEffectivePower,
} from "@/entities/legendary-event"
import type { LegendaryEventRosterUnit } from "@/entities/legendary-event"

import { planLaneConfig } from "./plan-inputs"
import type { PlanInputs, PlanLane } from "./plan-inputs"

const FULL_TEAM = 5

/** Why a lane has no team to suggest. */
export type LaneGap =
  /** The lane's battles have no known strength. */
  | { kind: "notEstimated" }
  /** Too few unlocked units fit the lane to make a team; `count` more do. */
  | { kind: "needUnits"; count: number }
  /** The strongest units that fit lose the first battle. */
  | { kind: "tooWeak" }
  /** Teams can win battles, but none adds points to what is already cleared. */
  | { kind: "nothingToGain" }

export function laneGap(
  planLane: PlanLane,
  roster: ReadonlyMap<string, LegendaryEventRosterUnit>,
  config: PlanInputs["config"]
): LaneGap {
  if (planLane.battlePowers.length === 0) return { kind: "notEstimated" }
  const strongest = planLane.lane.availableUnitIds
    .filter((unitId) => roster.has(unitId))
    .map((unitId) => ({
      unitId,
      power: unitEffectivePower(unitId, roster, config) ?? 0,
    }))
    .toSorted((a, b) => b.power - a.power)
  if (strongest.length < MIN_TEAM_MEMBERS) {
    return { kind: "needUnits", count: MIN_TEAM_MEMBERS - strongest.length }
  }
  const best = teamClearEstimate(
    strongest.slice(0, FULL_TEAM).map(({ unitId }) => unitId),
    planLane.battlePowers,
    roster,
    planLaneConfig(planLane, { config })
  )
  return { kind: (best?.depth ?? 0) > 0 ? "nothingToGain" : "tooWeak" }
}
