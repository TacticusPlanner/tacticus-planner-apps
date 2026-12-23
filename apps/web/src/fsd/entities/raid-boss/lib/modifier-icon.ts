import {
  abilityIcon,
  fieldNpcIcon,
  raidBossPortrait,
  statIcon,
} from "@workspace/game-catalog"
import type { StatIconKind } from "@workspace/game-catalog"

import type { ModifierEffect } from "./format-modifier"
import { parseSubtargets } from "./modifier-math"

const STAT_ICONS: Partial<Record<string, StatIconKind>> = {
  dmg: "damage",
  critDmg: "critDamage",
  critChance: "critDamage",
  fixedArmor: "armour",
  blockChance: "block",
  hits: "hits",
  movement: "movement",
}

/** The game's icon for what a prime modifier weakens: a stat, an ability or a unit. */
export function modifierIcon(
  modifier: Pick<ModifierEffect, "type" | "target" | "subtarget">
): string | undefined {
  const { type, target } = modifier
  if (type.startsWith("bossAbility")) return abilityIcon(target)
  if (type.startsWith("unit")) {
    const id =
      type === "unitAmountDecrease"
        ? (parseSubtargets(modifier)[0] ?? target)
        : target
    return fieldNpcIcon({ id }) ?? raidBossPortrait(id)
  }
  const stat = STAT_ICONS[target]
  return stat && statIcon(stat)
}
