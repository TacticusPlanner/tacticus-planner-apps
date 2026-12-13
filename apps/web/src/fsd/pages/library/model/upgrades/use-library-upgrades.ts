import { useCallback } from "react"
import { useTranslation } from "react-i18next"
import type { CampaignBattleStorageModel } from "@workspace/game-catalog"
import type { BattleId, UpgradeId } from "@workspace/game-domain"

import {
  mapCampaignBattleStorageToDomain,
  useDomainUpgrades,
  useUpgradesById,
} from "@/entities/rank-lookup"
import type {
  UpgradesById,
  UpgradeWithFarmLocations,
} from "@/entities/rank-lookup"
import { combineReadStates } from "@/shared/lib"
import type { Battle, ReadState } from "@/shared/lib"
import { useCatalogDataset } from "@/shared/local-data"

const toBattlesById = (
  records: CampaignBattleStorageModel[]
): ReadonlyMap<BattleId, Battle> =>
  new Map(
    records.map((record) => [
      record.id,
      mapCampaignBattleStorageToDomain(record),
    ])
  )

interface LibraryUpgradesData {
  upgrades: UpgradeWithFarmLocations[]
  upgradesById: UpgradesById
}

/**
 * The Library's Upgrades page data: the upgrades catalog (list and by id), the game's material names,
 * and the campaign battles the details' farm spots read, loaded on their own so a failed battles read
 * only affects "Where to farm". Public: catalog data only.
 */
export function useLibraryUpgrades() {
  const { t } = useTranslation("upgrades")
  const list = useDomainUpgrades()
  const byId = useUpgradesById()
  const battlesRead = useCatalogDataset("campaign-battles", toBattlesById)
  const read = combineReadStates(list, byId)
  const name = useCallback(
    (id: UpgradeId | string, fallback: string) =>
      t(`upgrades:${id}`, { defaultValue: fallback }),
    [t]
  )
  const data: ReadState<LibraryUpgradesData> =
    read.status === "ready"
      ? {
          status: "ready",
          retry: read.retry,
          data: { upgrades: read.data[0], upgradesById: read.data[1] },
        }
      : read
  return {
    read: data,
    name,
    battles: { status: battlesRead.status, retry: battlesRead.retry },
    battlesById: battlesRead.status === "ready" ? battlesRead.data : undefined,
  }
}
