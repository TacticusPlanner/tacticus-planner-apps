import { useCallback } from "react"
import { useTranslation } from "react-i18next"

import { useNumberFormat } from "@/shared/lib"
import { humanizeToken, modifierTextKey } from "./format-modifier"
import type { ModifierEffect } from "./format-modifier"
import { parseSubtargets } from "./modifier-math"
import { unitDisplayName } from "./unit-name"
import { useRaidBossLabels } from "./use-raid-boss-labels"

/** A prime modifier in the game's own words and the user's language: "Arc Scourge -30% Damage". */
export function useModifierText() {
  const { t } = useTranslation("raidBossModifiers")
  const { abilityName } = useRaidBossLabels()
  const numberFormat = useNumberFormat()

  return useCallback(
    (modifier: ModifierEffect) => {
      const { type, target, bossUnitSetId } = modifier
      const amount = numberFormat.format(Math.abs(modifier.amount))
      const unitName = (id: string) =>
        t(`units.${id}`, { defaultValue: unitDisplayName(id) })
      const ability = abilityName(target, humanizeToken(target))
      const sign = type.includes("Increase") ? "+" : "-"
      return t(`texts.${modifierTextKey(modifier)}`, {
        amount,
        ability,
        boss: unitName(bossUnitSetId),
        unit: unitName(
          type === "unitAmountDecrease"
            ? (parseSubtargets(modifier)[0] ?? target)
            : target
        ),
        // A modifier newer than the game text we ship.
        defaultValue: `${ability} ${sign}${amount}${type.includes("Pct") ? "%" : ""}`,
      })
    },
    [abilityName, numberFormat, t]
  )
}
