import type { ToughnessStanding } from "@/entities/unit"
import { itemStatsAt } from "@/shared/equipment"
import type { LadderItem } from "@/shared/equipment"

/** The defensive stat a Defensive item can favour. */
export type DefenceStat = "armour" | "health"

/** Which defensive stat a character is short of next to other characters. */
export type DefenceLean = {
  stat: DefenceStat
  /** 0–100: the share of characters with more of that stat at the same reference. */
  above: number
}

/** A stat leans when fewer than this share of characters have less of it… */
const LEAN_BELOW = 50
/** …and the other stat sits at least this many points higher. */
const LEAN_GAP = 10

/**
 * The stat a character's Defensive items should favour, from how its base Health and Armour compare
 * with every character's (the Library's "Stat percentiles"): the lower one, when it sits in the
 * bottom half and clearly below the other. Undefined when neither stands out.
 */
export function defenceLean(
  standing: ToughnessStanding | undefined
): DefenceLean | undefined {
  if (!standing) return undefined
  const { health, armour } = standing
  const stat: DefenceStat = armour.below < health.below ? "armour" : "health"
  const low = standing[stat]
  const other = stat === "armour" ? health : armour
  if (low.below >= LEAN_BELOW || other.below - low.below < LEAN_GAP)
    return undefined
  return { stat, above: low.above }
}

/** The served item stat that raises each defensive stat. */
const ITEM_STAT: Record<DefenceStat, string> = {
  armour: "armor",
  health: "hp",
}

/** How much of `stat` an item gives at a level. */
export function defenceStatAt(
  item: LadderItem,
  level: number,
  stat: DefenceStat
): number {
  return itemStatsAt(item, level)[ITEM_STAT[stat]] ?? 0
}
