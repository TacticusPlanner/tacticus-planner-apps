import { useMemo } from "react"
import type { CampaignBattleStorageModel } from "@workspace/game-catalog"

import { useCampaignDisplay } from "@/shared/lib"

import { battleNode } from "./campaign-library"
import type { CampaignLibraryEntry } from "./campaign-library"

/** A battle's name as the campaign battle dialog's title shows it (see `CampaignLocationName`). */
export interface CampaignBattleTitle {
  campaignName: string
  difficultyLabel?: string
  nodeLabel: string
}

/** Display names for the Library's campaigns and their battles. */
export function useCampaignLabels() {
  const { fullLabel, campaignName, difficultyLabel } = useCampaignDisplay()
  return useMemo(
    () => ({
      /** "Indomitus Mirror Elite", "Death Guard Extremis": the campaign with its tier. */
      name: (entry: Pick<CampaignLibraryEntry, "descriptor">) =>
        fullLabel(entry.descriptor),
      /** "Indomitus Mirror *Elite* 36", "Death Guard 3B": a battle's full location name. */
      battleTitle: (
        entry: Pick<CampaignLibraryEntry, "descriptor">,
        battle: Pick<CampaignBattleStorageModel, "nodeNumber" | "challenge">
      ): CampaignBattleTitle => {
        const node = battleNode(battle)
        const difficulty = difficultyLabel(entry.descriptor)
        return {
          campaignName: campaignName(entry.descriptor),
          difficultyLabel: difficulty || undefined,
          nodeLabel: difficulty ? `${difficulty} ${node}` : node,
        }
      },
    }),
    [fullLabel, campaignName, difficultyLabel]
  )
}
