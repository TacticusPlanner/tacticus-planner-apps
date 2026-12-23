import {
  calculateGoalResourceNeed,
  createUnitCoverage,
} from "@/entities/goal-farming"
import type { UnitCoverage } from "@/entities/goal-farming"

type NeedParams = Omit<
  Parameters<typeof calculateGoalResourceNeed>[0],
  "coveredAbilityTransitions" | "coveredRankSlots" | "craftedInventory"
>

/** How much of a goal's upgrades goals ranked ahead for the same unit already cover. */
export type GoalUpgradeCoverage = "partial" | "full"

/**
 * Whether goals ranked ahead cover some or all of a goal's upgrades: its need beside what they claimed
 * against its need alone, both before any stock. `undefined` when they cover nothing. Call it before
 * the goal claims its own share of `coverage`, which this leaves unchanged.
 */
export function goalUpgradeCoverage(
  params: NeedParams,
  coverage: UnitCoverage
): GoalUpgradeCoverage | undefined {
  const claimed =
    coverage.rankSlots.size +
    coverage.primary.size +
    coverage.secondary.size +
    coverage.mowSlots.size
  if (claimed === 0) return undefined
  const { goalType } = params.detail
  if (goalType !== "Rank" && goalType !== "Ability" && goalType !== "Upgrade")
    return undefined

  // The need claims into whatever coverage and crafted stock it is given, so it gets copies or none.
  const pieces = (claims: UnitCoverage | undefined) =>
    (
      calculateGoalResourceNeed({
        ...params,
        coveredRankSlots: claims?.rankSlots,
        coveredAbilityTransitions: claims,
        craftedInventory: undefined,
      })?.upgrades ?? []
    ).reduce((sum, need) => sum + need.count, 0)
  const alone = pieces(undefined)
  const left = pieces({
    ...createUnitCoverage(),
    primary: new Set(coverage.primary),
    secondary: new Set(coverage.secondary),
    mowSlots: new Set(coverage.mowSlots),
    rankSlots: new Set(coverage.rankSlots),
  })
  if (left >= alone) return undefined
  return left === 0 ? "full" : "partial"
}
