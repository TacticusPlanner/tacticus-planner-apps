import { rarityRank } from "@workspace/game-domain"
import type { Rarity, UpgradeStat } from "@workspace/game-domain"

import { firstDifference } from "@/shared/lib"

/** The game's three upgrade stats, as the catalog names them, in the game's order. */
export const UPGRADE_STATS = [
  "Health",
  "Damage",
  "Armour",
] as const satisfies readonly UpgradeStat[]

export const isUpgradeStat = (value: string): value is UpgradeStat =>
  (UPGRADE_STATS as readonly string[]).includes(value)

/** The catalog's label for the game's placeholder materials, which no list or search shows. */
const PLACEHOLDER_UPGRADE_LABEL = "Coming soon"

export const isPlaceholderUpgrade = (upgrade: { label: string }) =>
  upgrade.label === PLACEHOLDER_UPGRADE_LABEL

/** Where a stat sorts: Health, Damage, Armour, then any other. */
export const upgradeStatRank = (stat: string) => {
  const index = (UPGRADE_STATS as readonly string[]).indexOf(stat)
  return index === -1 ? UPGRADE_STATS.length : index
}

interface OrderedUpgrade {
  rarity: Rarity
  stat: string
  crafted: boolean
}

/**
 * The order upgrade materials are listed in, short of their names: highest rarity first, then stat
 * (Health, Damage, Armour, then any other), basic before crafted. 0 leaves the tie to the name.
 */
export const compareUpgradeOrder = (a: OrderedUpgrade, b: OrderedUpgrade) =>
  firstDifference(
    rarityRank(b.rarity) - rarityRank(a.rarity),
    upgradeStatRank(a.stat) - upgradeStatRank(b.stat),
    Number(a.crafted) - Number(b.crafted)
  )
