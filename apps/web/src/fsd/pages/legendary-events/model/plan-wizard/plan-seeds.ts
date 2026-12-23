import type { Rank } from "@workspace/game-domain"
import { rankOrder } from "@workspace/game-domain"

import { nextUpgradeSteps, rankUpSteps } from "@/entities/legendary-event"
import type {
  LegendaryEventRosterUnit,
  UpgradeStep,
} from "@/entities/legendary-event"

import type { PlanInputs } from "./plan-inputs"

type SeedInputs = Pick<PlanInputs, "roster" | "initialRarityOf">

/** An upgrade the plan starts from before the search adds its own: a unit taken to a rank, or only
 *  unlocked (`rank` null). */
export interface SeedUpgrade {
  unitId: string
  rank: Rank | null
}

/** An upgrade of the plan created last, and whether the player had added it. */
export interface CreatedUpgrade extends SeedUpgrade {
  own: boolean
}

/** A starting upgrade with its steps. */
export interface UpgradeSeed {
  unitId: string
  steps: UpgradeStep[]
  /** The player added it, rather than the plan created last. */
  own: boolean
}

const rosterUnit = (
  { roster }: Pick<SeedInputs, "roster">,
  unitId: string
): LegendaryEventRosterUnit | undefined =>
  roster.find((unit) => unit.unitId === unitId)

/** The ranks a unit can be taken to: each one above its own that the game has released. */
export function seedRanks(inputs: SeedInputs, unitId: string): Rank[] {
  const unit = rosterUnit(inputs, unitId)
  const initialRarity = inputs.initialRarityOf(unitId)
  return rankOrder.filter(
    (rank) => rankUpSteps(unit, unitId, initialRarity, rank) !== null
  )
}

function stepsTo(
  inputs: SeedInputs,
  from: LegendaryEventRosterUnit | undefined,
  { unitId, rank }: SeedUpgrade
): UpgradeStep[] | null {
  const initialRarity = inputs.initialRarityOf(unitId)
  if (rank !== null) return rankUpSteps(from, unitId, initialRarity, rank)
  return from ? null : nextUpgradeSteps(undefined, unitId, initialRarity)
}

/**
 * The upgrades a plan starts from, each unit's later one continuing from its earlier one: the
 * player's own first, then the others of the plan created last. A unit whose own upgrade differs from
 * the one that plan had, or that the player asked to leave out, loses its created ones; one the roster
 * has passed since is dropped.
 */
export function upgradeSeeds(
  inputs: SeedInputs,
  own: readonly SeedUpgrade[],
  created: readonly CreatedUpgrade[],
  skipped: ReadonlySet<string>
): UpgradeSeed[] {
  // Created ones of a unit continue from its own upgrade, so they hold only behind the same one.
  const ownRank = (list: readonly SeedUpgrade[], unitId: string) =>
    list.find((seed) => seed.unitId === unitId)?.rank
  const createdOwn = created.filter((seed) => seed.own)
  const reached = new Map<string, LegendaryEventRosterUnit>()
  const kept = [
    ...own.map((seed) => ({ ...seed, own: true })),
    ...created
      .filter(
        ({ own: isOwn, unitId }) =>
          !isOwn &&
          !skipped.has(unitId) &&
          ownRank(own, unitId) === ownRank(createdOwn, unitId)
      )
      .map((seed) => ({ ...seed, own: false })),
  ]
  return kept.flatMap((seed) => {
    const from = reached.get(seed.unitId) ?? rosterUnit(inputs, seed.unitId)
    const steps = stepsTo(inputs, from, seed)
    const last = steps?.at(-1)
    if (!steps || !last) return []
    reached.set(seed.unitId, last.unit)
    return [{ unitId: seed.unitId, steps, own: seed.own }]
  })
}

/** What an upgrade is as a starting one: where its last step leaves the unit. */
export function seedOf({
  unitId,
  steps,
}: Pick<UpgradeSeed, "unitId" | "steps">): SeedUpgrade {
  const rank = steps.findLast((step) => step.kind === "rank")
  return { unitId, rank: rank?.kind === "rank" ? rank.rank : null }
}
