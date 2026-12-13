import { useTranslation } from "react-i18next"
import { rarityIcon, statIcon } from "@workspace/game-catalog"
import type { StatIconKind } from "@workspace/game-catalog"
import type { Rarity } from "@workspace/game-domain"

import { EntityIcon } from "@/shared/ui"

const STAT_ICON_KINDS: Partial<Record<string, StatIconKind>> = {
  Health: "health",
  Damage: "damage",
  Armour: "armour",
}

/**
 * The line under a material's name in its details: rarity and stat, each with its game icon before the
 * name, then basic or crafted. The icons are decorative, since the name follows each one.
 */
export function MaterialTraits({
  rarity,
  stat,
  crafted,
}: {
  rarity: Rarity
  stat: string
  crafted: boolean
}) {
  const { t } = useTranslation(["inventory", "progression"])
  const statKind = STAT_ICON_KINDS[stat]
  return (
    <span
      className="flex flex-wrap items-center gap-x-3 gap-y-1"
      data-testid="upgrade-material-traits"
    >
      <span className="inline-flex items-center gap-1">
        <EntityIcon alt="" size="icon" src={rarityIcon(rarity)} />
        {t(`progression:rarities.${rarity}`, { defaultValue: rarity })}
      </span>
      <span className="inline-flex items-center gap-1">
        {statKind === undefined ? null : (
          <EntityIcon alt="" size="icon" src={statIcon(statKind)} />
        )}
        {t(`upgrades.stats.${stat}`, { defaultValue: stat })}
      </span>
      <span>
        {t(`upgrades.toolbar.kinds.${crafted ? "crafted" : "basic"}`)}
      </span>
    </span>
  )
}
