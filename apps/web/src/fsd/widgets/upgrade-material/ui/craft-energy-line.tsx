import { Info } from "lucide-react"
import { useTranslation } from "react-i18next"
import type { BattleId, UpgradeId } from "@workspace/game-domain"

import type { UpgradeWithFarmLocations } from "@/entities/rank-lookup"
import { useNumberFormat } from "@/shared/lib"
import type { Battle } from "@/shared/lib"
import { EntityIcon, HintTrigger, energyIconUrl } from "@/shared/ui"

import { craftEnergy } from "../lib/craft-energy"

/** The energy to farm the parts of one crafted upgrade, each at its cheapest battle; nothing until
 *  the campaign battles are read. */
export function CraftEnergyLine({
  upgradeId,
  upgradesById,
  battlesById,
}: {
  upgradeId: UpgradeId
  upgradesById: ReadonlyMap<UpgradeId, UpgradeWithFarmLocations> | undefined
  battlesById: ReadonlyMap<BattleId, Battle> | undefined
}) {
  const { t } = useTranslation("inventory")
  const numbers = useNumberFormat({ maximumFractionDigits: 0 })
  if (!upgradesById || !battlesById) return null
  const { energy, unfarmable } = craftEnergy(
    upgradeId,
    1,
    upgradesById,
    (battleId) => battlesById.get(battleId)?.energyCost
  )
  const text =
    energy === 0 && unfarmable.length > 0
      ? t("upgrades.details.craftEnergyNone")
      : t(
          unfarmable.length > 0
            ? "upgrades.details.craftEnergyPartial"
            : "upgrades.details.craftEnergy",
          { energy: numbers.format(energy) }
        )
  return (
    <p
      className="flex items-center gap-1 text-sm text-muted-foreground"
      data-testid="upgrade-material-craft-energy"
    >
      <EntityIcon alt="" size="icon" src={energyIconUrl} />
      <span className="tabular-nums">{text}</span>
      <HintTrigger label={t("upgrades.details.craftEnergyHint")}>
        <Info aria-hidden className="size-icon-sm" />
      </HintTrigger>
    </p>
  )
}
