import type { RaidBossEncounterModifier } from "../model/types"
import { parseSubtargets } from "./modifier-math"

/** Splits a camelCase / PascalCase identifier into space-separated words. */
export function humanizeToken(token: string): string {
  return token
    .replaceAll(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replaceAll(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replaceAll(/[_-]+/g, " ")
    .trim()
}

/** What a modifier does, and to which boss: enough to put it into words (`useModifierText`). */
export type ModifierEffect = Pick<
  RaidBossEncounterModifier,
  "type" | "target" | "subtarget" | "amount"
> & { bossUnitSetId: string }

/** The modifier's key in `raidBossModifiers:texts`, the game's own texts (see generate-raid-boss-i18n). */
export function modifierTextKey(
  modifier: Pick<ModifierEffect, "type" | "target" | "subtarget">
): string {
  // The game has one text for the variables that change together, under the first of them.
  const [variable] = parseSubtargets(modifier)
  if (modifier.type === "unitAmountDecrease") return "Unit_Amount"
  if (modifier.type.startsWith("unitStat")) return `Unit_${variable}`
  if (!modifier.type.startsWith("bossAbility")) return modifier.target
  return ["Ability", modifier.target, variable].filter(Boolean).join("_")
}
