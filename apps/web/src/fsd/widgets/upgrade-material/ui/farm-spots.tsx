import { useTranslation } from "react-i18next"
import { Info } from "lucide-react"
import { campaignDescriptor } from "@workspace/game-catalog"
import type { BattleId } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"

import { numberFormat, useCampaignDisplay } from "@/shared/lib"
import type { Battle, FarmLocation } from "@/shared/lib"
import {
  CampaignLocationName,
  EntityIcon,
  energyIconUrl,
  HintTrigger,
} from "@/shared/ui"

import { bestFarmSpots } from "../lib/material-sources"

/** Where a basic material drops, cheapest energy per drop first; a loading or retry line while the
 *  campaign battles are read, so a failed read never reads as "no campaign battle drops it". */
export function FarmSpots({
  farmLocations,
  battles,
  battlesById,
}: {
  farmLocations: readonly FarmLocation[]
  /** The campaign battles read, so a failed read is not shown as "no farm locations". */
  battles: { status: "loading" | "ready" | "error"; retry: () => void }
  battlesById: ReadonlyMap<BattleId, Battle> | undefined
}) {
  const { t, i18n } = useTranslation("inventory")
  const spots = bestFarmSpots(
    farmLocations,
    (battleId) => battlesById?.get(battleId)?.energyCost
  )
  return (
    <section
      className="flex flex-col gap-2"
      data-testid="inventory-material-farm"
    >
      <h3 className="flex items-center gap-1 text-sm font-semibold">
        {t("upgrades.details.farm")}
        <HintTrigger label={t("upgrades.details.energyHint")}>
          <Info aria-hidden className="size-icon-sm text-muted-foreground" />
        </HintTrigger>
      </h3>
      {battles.status === "loading" ? (
        <p className="text-sm text-muted-foreground" role="status">
          {t("upgrades.details.farmLoading")}
        </p>
      ) : battles.status === "error" ? (
        <p
          className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
          role="status"
        >
          {t("upgrades.details.farmFailed")}
          <Button onClick={battles.retry} size="sm" variant="outline">
            {t("upgrades.retry")}
          </Button>
        </p>
      ) : spots.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("upgrades.details.noFarm")}
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5 text-sm">
          {spots.map((spot) => (
            <li
              className="flex flex-wrap items-center justify-between gap-x-3"
              key={spot.battleId}
            >
              <span className="font-medium">
                <BattleName battle={battlesById?.get(spot.battleId)} />
              </span>
              <span className="flex items-center gap-1 text-muted-foreground tabular-nums">
                <EntityIcon alt="" size="icon" src={energyIconUrl} />
                {t("upgrades.details.energyPerItem", {
                  energy: numberFormat(i18n.language, {
                    maximumFractionDigits: 1,
                  }).format(spot.energyPerItem),
                })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** A campaign battle in the app's one location format ("Fall of Cadia *Elite* 22"). */
function BattleName({ battle }: { battle: Battle | undefined }) {
  const { t } = useTranslation("inventory")
  const { campaignName, difficultyLabel } = useCampaignDisplay()
  const descriptor = battle
    ? campaignDescriptor(battle.campaignGroupId, battle.type, battle.challenge)
    : undefined
  // A battle or campaign the catalog doesn't know yet: never show its raw id.
  if (!battle || !descriptor) return t("upgrades.details.unknownBattle")
  const difficulty = difficultyLabel(descriptor)
  const node = `${battle.nodeNumber}${battle.challenge ? "B" : ""}`
  return (
    <CampaignLocationName
      campaignName={campaignName(descriptor)}
      difficultyLabel={difficulty}
      nodeLabel={difficulty ? `${difficulty} ${node}` : node}
    />
  )
}
