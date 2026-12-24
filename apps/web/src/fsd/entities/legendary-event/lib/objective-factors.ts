import type {
  LegendaryEvent,
  LegendaryEventLane,
  LegendaryEventLaneId,
  LegendaryEventUnit,
} from "../model/types"
import type { ClearEstimateConfig, ClearEstimateRoster } from "./clear-estimate"
import { objectivesSatisfied } from "./objective-match"

/**
 * How much of its power a team that covers an objective really brings to that lane, by event, lane
 * and the objective's catalog `index`; 1 for every objective not listed. Listed only where logged
 * results are clearly worse than the curve reads: at least 100 logged battles that cleared 15 points
 * or more below the curve's chance. The factor is the curve's likely ratio over the ratio at which
 * the objective's teams cleared half their battles.
 *
 * Lysander Beta, Psyker (run 2, Dec 13–19, 2026): teams of five psykers cleared 53% of the battles
 * they had one to three times the power for, against 83% for every other team, and half of them at
 * ratio 1.65 (with the lane's Black Templars at their refitted NPC tiers). The same psykers in mixed teams did as well as anyone, so the factor is the team's, not
 * the units'.
 *
 * Web constants, as the curve's: refit them together and bump `CLEAR_ESTIMATE_CURVE_VERSION`.
 */
const OBJECTIVE_POWER_FACTORS: Readonly<
  Record<
    string,
    Partial<Record<LegendaryEventLaneId, Readonly<Record<number, number>>>>
  >
> = {
  astarLysander: { beta: { 3: 0.65 } },
}

/** A set of units whose teams bring less power to a lane than they have. */
export interface CoverageFactor {
  /** The lane's units that satisfy the objective: a team only of them covers it. */
  unitIds: ReadonlySet<string>
  factor: number
}

/** The estimate config of one lane: the event-wide one, with the lane's objective factors when it has
 *  any (`OBJECTIVE_POWER_FACTORS`). Every team estimate on a lane reads this one. */
export function laneEstimateConfig(
  config: ClearEstimateConfig,
  eventId: LegendaryEvent["id"],
  laneId: LegendaryEventLaneId,
  lane: Pick<LegendaryEventLane, "allowedUnitsFilter" | "unitsRestrictions">,
  units: readonly LegendaryEventUnit[]
): ClearEstimateConfig {
  const factors = OBJECTIVE_POWER_FACTORS[eventId]?.[laneId]
  if (!factors) return config
  return {
    ...config,
    coverageFactors: Object.entries(factors).map(([index, factor]) => ({
      factor,
      unitIds: new Set(
        units
          .filter((unit) =>
            objectivesSatisfied(unit, lane).includes(Number(index))
          )
          .map((unit) => unit.id as string)
      ),
    })),
  }
}

/** The factor of a team on its lane: the product of every objective factor all its members share, 1
 *  for a team that covers none. */
export function teamCoverageFactor(
  memberUnitIds: readonly string[],
  factors: ClearEstimateConfig["coverageFactors"]
): number {
  return (factors ?? [])
    .filter(({ unitIds }) => memberUnitIds.every((id) => unitIds.has(id)))
    .reduce((product, { factor }) => product * factor, 1)
}

/** `teamCoverageFactor` of the members the player owns: a locked one adds no power, so it can't lift
 *  the factor either. 1 when none is owned. */
export function ownedCoverageFactor(
  memberUnitIds: readonly string[],
  roster: ClearEstimateRoster,
  factors: ClearEstimateConfig["coverageFactors"]
): number {
  const owned = memberUnitIds.filter((id) => roster.has(id))
  return owned.length > 0 ? teamCoverageFactor(owned, factors) : 1
}
