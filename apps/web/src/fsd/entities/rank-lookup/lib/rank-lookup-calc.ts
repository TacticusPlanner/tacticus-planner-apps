import { firstRank, rankIndex, rankOrder } from "@workspace/game-domain"

import type {
  BaseUpgradeNeed,
  Character,
  RankUpGroup,
  UpgradeAmount,
  Upgrade,
} from "./rank-lookup.domain"
import type { UpgradeId, Rank } from "@workspace/game-domain"

export type {
  BaseUpgradeNeed,
  Character,
  RecipeIngredient,
  RankUpGroup,
  UpgradeAmount,
  Upgrade,
} from "./rank-lookup.domain"

const rankUpgradeMap = (character: Character): Map<Rank, UpgradeId[]> =>
  new Map(
    character.rankUpUpgrades.map((entry) => [entry.rank, entry.upgradeIds])
  )

/** Every rank's `upgradeIds` are ordered as 2 rows of 3 stats, interleaved
 * `[Health, Health, Damage, Damage, Armour, Armour]` — the "top row" (indices 0/2/4) is the first
 * of each stat pair. */
const topRow = (upgrades: readonly UpgradeId[]): UpgradeId[] =>
  upgrades.filter((_, index) => index % 2 === 0)

/** The first `count` upgrades in book-reading order (top row left to right, then bottom row) — the
 * order the game gates a Diamond3+ rank's slots by level, one level each. */
const bookOrder = (
  upgrades: readonly UpgradeId[],
  count: number
): UpgradeId[] =>
  [0, 2, 4, 1, 3, 5]
    .slice(0, count)
    .map((index) => upgrades[index])
    .filter((id): id is UpgradeId => id !== undefined)

/**
 * The upgrade ids applied to take `character` from `rankStart` up to (but not including) `rankEnd`.
 * At the target rank, one of (checked in this order):
 * - `topRowCount` > 0 includes just the first N of the *top row* (Health, then + Damage, then +
 *   Armour — a below-Diamond3 rank's only independently-appliable upgrades, since its bottom row
 *   needs a further level first),
 * - `appliedUpgrades` > 0 includes just the first N upgrades in book-reading order (top row, then
 *   bottom row — V1's "N of 6" partial target, Diamond3+ only, matching the order the game gates
 *   those slots by level), or
 * - `pointFive` includes the whole top row (indices 0/2/4) — V1's "Rank Point Five", equivalent to
 *   `topRowCount: 3`.
 * A same-rank range may still return its configured partial target; a clean same-rank or inverted
 * range returns `[]`.
 */
export function rankUpUpgradeIds(
  character: Character,
  rankStart: Rank,
  rankEnd: Rank,
  pointFive: boolean,
  appliedUpgrades = 0,
  topRowCount = 0
): UpgradeId[] {
  if (rankIndex(rankStart) > rankIndex(rankEnd)) return []

  const byRank = rankUpgradeMap(character)
  const ids: UpgradeId[] = []
  for (let i = rankIndex(rankStart); i < rankIndex(rankEnd); i++) {
    const rank = rankOrder[i]
    if (rank !== undefined) ids.push(...(byRank.get(rank) ?? []))
  }
  const endUpgrades = byRank.get(rankEnd) ?? []
  if (topRowCount > 0) {
    ids.push(...topRow(endUpgrades).slice(0, topRowCount))
  } else if (appliedUpgrades > 0) {
    ids.push(...bookOrder(endUpgrades, appliedUpgrades))
  } else if (pointFive) {
    ids.push(...topRow(endUpgrades))
  }
  return ids
}

/** Per rank-step grouping for the "rank → rank" sections, plus an optional partial group at the end
 * — see `rankUpUpgradeIds` for the `pointFive`/`appliedUpgrades`/`topRowCount` semantics. */
export function groupUpgradesByRank(
  character: Character,
  rankStart: Rank,
  rankEnd: Rank,
  pointFive: boolean,
  appliedUpgrades = 0,
  topRowCount = 0
): RankUpGroup[] {
  if (rankIndex(rankStart) > rankIndex(rankEnd)) return []

  const byRank = rankUpgradeMap(character)
  const groups: RankUpGroup[] = []
  for (let i = rankIndex(rankStart); i < rankIndex(rankEnd); i++) {
    const fromRank = rankOrder[i]
    const toRank = rankOrder[i + 1]
    if (fromRank === undefined || toRank === undefined) continue
    groups.push({
      fromRank,
      toRank,
      upgradeIds: byRank.get(fromRank) ?? [],
    })
  }
  const endUpgrades = byRank.get(rankEnd) ?? []
  const partial =
    topRowCount > 0
      ? topRow(endUpgrades).slice(0, topRowCount)
      : appliedUpgrades > 0
        ? bookOrder(endUpgrades, appliedUpgrades)
        : pointFive
          ? topRow(endUpgrades)
          : []
  if (partial.length > 0) {
    groups.push({
      fromRank: rankEnd,
      toRank: rankEnd,
      upgradeIds: partial,
      pointFive: true,
    })
  }
  return groups
}

/**
 * Shared reducer behind both `aggregateBaseUpgrades` (each input counted once) and
 * `aggregateOwnedBaseUpgrades` (each input counted by its owned amount): expands crafted upgrades
 * through their recipe (recursively, multiplying ingredient counts by the incoming amount); base
 * upgrades (and unknown ids) are counted directly. Keeping this in one place means "required" and
 * "owned" totals are always reduced to base-upgrade ids the same way, so they stay comparable.
 */
function reduceToBaseUpgrades(
  entries: UpgradeAmount[],
  upgradesById: ReadonlyMap<UpgradeId, Upgrade>
): Map<UpgradeId, number> {
  const counts = new Map<UpgradeId, number>()

  const add = (id: UpgradeId, multiplier: number) => {
    const upgrade = upgradesById.get(id)
    if (upgrade?.crafted && upgrade.recipe.length > 0) {
      for (const ingredient of upgrade.recipe) {
        add(ingredient.material, multiplier * ingredient.count)
      }
    } else {
      counts.set(id, (counts.get(id) ?? 0) + multiplier)
    }
  }

  for (const entry of entries) add(entry.id, entry.amount)

  return counts
}

/**
 * Reduce a flat list of applied upgrade ids to the non-crafted **base** upgrades needed, summing counts.
 * Crafted upgrades are expanded through their recipe (recursively, multiplying ingredient counts);
 * base upgrades (and unknown ids) are counted directly.
 */
export function aggregateBaseUpgrades(
  upgradeIds: UpgradeId[],
  upgradesById: ReadonlyMap<UpgradeId, Upgrade>
): BaseUpgradeNeed[] {
  const counts = reduceToBaseUpgrades(
    upgradeIds.map((id) => ({ id, amount: 1 })),
    upgradesById
  )
  return [...counts].map(([id, count]) => ({ id, count }))
}

/**
 * The crafted upgrades among `upgradeIds` (the slots of a rank range, as `rankUpUpgradeIds` returns
 * them), each counted once per slot it fills, in first-seen order. Crafted parts inside their recipes
 * are not listed: they are what the slot upgrade is made of, and `aggregateBaseUpgrades` already
 * reduces every recipe to base materials.
 */
export function aggregateCraftedUpgrades(
  upgradeIds: readonly UpgradeId[],
  upgradesById: ReadonlyMap<UpgradeId, Upgrade>
): BaseUpgradeNeed[] {
  const counts = new Map<UpgradeId, number>()
  for (const id of upgradeIds) {
    if (!upgradesById.get(id)?.crafted) continue
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return [...counts].map(([id, count]) => ({ id, count }))
}

/**
 * Same reduction as `aggregateBaseUpgrades`, but for entries that already carry an explicit target
 * amount (e.g. an Upgrade goal's `{upgradeId, quantity}` targets) instead of being counted once per
 * occurrence in a flat id list — the "required, with quantities" sibling to
 * `aggregateOwnedBaseUpgrades`'s "owned, with quantities".
 */
export function aggregateBaseUpgradeAmounts(
  entries: UpgradeAmount[],
  upgradesById: ReadonlyMap<UpgradeId, Upgrade>
): BaseUpgradeNeed[] {
  const counts = reduceToBaseUpgrades(entries, upgradesById)
  return [...counts].map(([id, count]) => ({ id, count }))
}

/**
 * The base-upgrade totals a player already "has" toward a rank-up: upgrades already applied to the
 * character (counted once each — see `appliedUpgradeIds`) plus everything sitting in their inventory,
 * both base materials and already-crafted higher-tier upgrades (counted by owned amount). Reduced
 * through the same crafted-recipe expansion as `aggregateBaseUpgrades` so the two totals are directly
 * comparable at the same (base-upgrade) granularity.
 */
export function aggregateOwnedBaseUpgrades(
  appliedIds: UpgradeId[],
  inventoryUpgrades: UpgradeAmount[],
  upgradesById: ReadonlyMap<UpgradeId, Upgrade>
): BaseUpgradeNeed[] {
  const counts = reduceToBaseUpgrades(
    [...appliedIds.map((id) => ({ id, amount: 1 })), ...inventoryUpgrades],
    upgradesById
  )
  return [...counts].map(([id, count]) => ({ id, count }))
}

/**
 * Upgrade ids already applied to `character`, given its actual synced `currentRank` and the indices
 * of already-filled slots at that rank (partial progress toward the next rank). Every upgrade for
 * ranks strictly below `currentRank` is included unconditionally — reaching a rank requires having
 * applied all of the previous rank's upgrades — via the same `rankUpUpgradeIds` used for the
 * "required" side. `appliedSlotIndices` then selects which of `currentRank`'s own (not-yet-promoted)
 * upgrades are already filled in, by position — mirrors the point-five filter's index convention
 * (each rank's `upgradeIds` is ordered `[Health, Health, Damage, Damage, Armour, Armour]`).
 *
 * `fromRank` limits the result to what was applied from that rank on: a goal or lookup that starts
 * at Gold III must not count the Stone–Gold upgrades already consumed into the unit as stock toward
 * Gold III → Diamond III (they reduce to the same base materials and would cover the need).
 */
export function appliedUpgradeIds(
  character: Character,
  currentRank: Rank,
  appliedSlotIndices: readonly number[],
  fromRank: Rank = firstRank
): UpgradeId[] {
  if (rankIndex(currentRank) < rankIndex(fromRank)) return []
  const byRank = rankUpgradeMap(character)
  const ids = rankUpUpgradeIds(character, fromRank, currentRank, false)
  const currentRankUpgrades = byRank.get(currentRank) ?? []
  ids.push(
    ...currentRankUpgrades.filter((_, index) =>
      appliedSlotIndices.includes(index)
    )
  )
  return ids
}

/**
 * The inventory as base-upgrade totals, the form `rankUpReadiness` compares against: crafted
 * upgrades are reduced through their recipes, so an already-crafted upgrade counts toward its
 * ingredients. Compute it once and reuse it across characters.
 */
export function inventoryBaseUpgrades(
  inventoryUpgrades: UpgradeAmount[],
  upgradesById: ReadonlyMap<UpgradeId, Upgrade>
): ReadonlyMap<UpgradeId, number> {
  return reduceToBaseUpgrades(inventoryUpgrades, upgradesById)
}

/**
 * Whether the inventory (`ownedBase`, from `inventoryBaseUpgrades`) covers every base material
 * still needed to fill `currentRank`'s upgrade slots: the slots not in `appliedSlotIndices` are
 * reduced to base upgrades and every need must be met. A rank with every slot filled is ready; a
 * rank the catalog lists no upgrades for is not, since nothing could be checked. The inventory is
 * not reserved, so two characters can both be ready on the same materials; whether `currentRank` is
 * below the rarity's cap is the caller's concern.
 */
export function rankUpReadiness(
  character: Character,
  currentRank: Rank,
  appliedSlotIndices: readonly number[],
  ownedBase: ReadonlyMap<UpgradeId, number>,
  upgradesById: ReadonlyMap<UpgradeId, Upgrade>
): boolean {
  const slots = rankUpgradeMap(character).get(currentRank)
  if (!slots) return false
  const remaining = slots.filter(
    (_, index) => !appliedSlotIndices.includes(index)
  )
  if (remaining.length === 0) return true
  return aggregateBaseUpgrades(remaining, upgradesById).every(
    (need) => (ownedBase.get(need.id) ?? 0) >= need.count
  )
}
