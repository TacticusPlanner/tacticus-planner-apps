import type { Rank, Rarity, UpgradeId } from "@workspace/game-domain"

import type { LocationViewModel } from "@/shared/ui"

export type BaseUpgradeViewModel = {
  id: UpgradeId
  count: number
  /** Raw owned amount (applied to the character + inventory, base+crafted expanded to this base
   *  upgrade) — uncapped, so a player can see they have more than enough. 0 unless the "include my
   *  upgrades" toggle is on and the player is signed in. */
  owned: number
  /** `max(0, count - owned)` — never negative. Equals `count` when owned is 0. */
  missing: number
  label: string
  rarity: Rarity
  crafted: boolean
  campaignLocations: LocationViewModel[]
  eventLocations: LocationViewModel[]
}

/** A crafted upgrade the range's slots take, with the energy to farm its parts. */
export type CraftedUpgradeViewModel = {
  id: UpgradeId
  /** Slots in the range it fills. */
  count: number
  /** Copies already applied to those slots plus crafted copies in the inventory; 0 unless "include
   *  my upgrades" is on. Uncapped. */
  owned: number
  /** `max(0, count - owned)`. */
  missing: number
  label: string
  rarity: Rarity
  /** Its Library › Upgrades details (recipe, Used by). */
  href: string
  /** Energy to farm the parts of one, each part at its cheapest battle; null when no part is
   *  farmable. */
  energyEach: number | null
  /** `energyEach × missing`; null with `energyEach`. */
  energyTotal: number | null
  /** True when some part no battle drops is left out of the energy. */
  energyPartial: boolean
}

export type RecipeViewModel = {
  id: UpgradeId
  label: string
  count: number
  rarity: Rarity
  crafted: boolean
  children: RecipeViewModel[]
}

export type UpgradeViewModel = {
  id: UpgradeId
  label: string
  rarity: Rarity
  crafted: boolean
  recipe: RecipeViewModel[]
  /** True when this specific upgrade instance is already applied to the selected character (only
   *  set when the "include my upgrades" toggle is on) — a hard, positional fact, unlike the
   *  aggregate owned/missing counts on `BaseUpgradeViewModel`. */
  owned: boolean
}

export type RankGroupViewModel = {
  fromRank: Rank
  toRank: Rank
  pointFive?: boolean
  health: UpgradeViewModel[]
  damage: UpgradeViewModel[]
  armour: UpgradeViewModel[]
}
