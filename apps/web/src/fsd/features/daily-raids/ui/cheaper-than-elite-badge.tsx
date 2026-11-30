import { Zap } from "lucide-react"
import { useTranslation } from "react-i18next"
import type { BattleId } from "@workspace/game-domain"

import { useNumberFormat } from "@/shared/lib"
import { HintTrigger } from "@/shared/ui"

import { cheaperThanEliteKey } from "../model/cheaper-than-elite"
import type { CheaperThanElite } from "../model/cheaper-than-elite"
import { useMaterialDetailsSource } from "../model/material-details-context"

/**
 * Says why Raids picks a non-Elite node while an Elite node for the same drop is unlocked: it costs
 * less energy per item (UserJot REQ-206). Reads the surrounding page's plan run; renders nothing
 * outside one, or when no raidable Elite node drops the item for less.
 */
export function CheaperThanEliteBadge({
  battleId,
  resourceId,
}: {
  battleId: BattleId
  resourceId: string
}) {
  const cheaper = useMaterialDetailsSource()?.raids.cheaperThanElite?.get(
    cheaperThanEliteKey(battleId, resourceId)
  )
  return cheaper ? (
    <CheaperThanEliteHint battleId={battleId} cheaper={cheaper} />
  ) : null
}

function CheaperThanEliteHint({
  battleId,
  cheaper,
}: {
  battleId: BattleId
  cheaper: CheaperThanElite
}) {
  const { t } = useTranslation("dailies")
  const number = useNumberFormat({ maximumFractionDigits: 1 })
  const label = t("cheaperThanElite.badge")
  return (
    <HintTrigger
      className="shrink-0 gap-1 text-xs text-muted-foreground"
      data-testid={`cheaper-than-elite-${battleId}`}
      hint={t("cheaperThanElite.help", {
        energy: number.format(cheaper.energyPerItem),
        elite: number.format(cheaper.eliteEnergyPerItem),
      })}
      label={label}
    >
      <Zap aria-hidden className="size-icon-sm" />
      <span>{label}</span>
    </HintTrigger>
  )
}
