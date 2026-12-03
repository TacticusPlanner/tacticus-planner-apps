import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import { campaignDescriptor } from "@workspace/game-catalog"
import type {
  CharacterStorageModel,
  EquipmentStorageModel,
  MowStorageModel,
  UpgradeStorageModel,
} from "@workspace/game-catalog"

import { useCampaignDisplay } from "@/shared/lib"

import type { ExportNames } from "./export-names"

type Catalog = {
  characters: ReadonlyMap<string, CharacterStorageModel>
  mows: ReadonlyMap<string, MowStorageModel>
  upgrades: ReadonlyMap<string, UpgradeStorageModel>
  equipment: ReadonlyMap<string, EquipmentStorageModel>
}

/** The export's name resolvers in the current UI language, falling back to the catalog's English
 *  name and then to the id, as the rest of the planner does. */
export function useExportNames(catalog: Catalog): ExportNames {
  const { t } = useTranslation([
    "characters",
    "mows",
    "factions",
    "upgrades",
    "equipmentItems",
  ])
  const { fullLabel } = useCampaignDisplay()
  return useMemo(
    (): ExportNames => ({
      unit: (kind, unitId) =>
        kind === "mow"
          ? t(`mows:${unitId}`, {
              defaultValue: catalog.mows.get(unitId)?.name ?? unitId,
            })
          : t(`characters:${unitId}`, {
              defaultValue: catalog.characters.get(unitId)?.name ?? unitId,
            }),
      faction: (factionId) =>
        t(`factions:${factionId}`, { defaultValue: factionId }),
      upgrade: (upgradeId) =>
        t(`upgrades:${upgradeId}`, {
          defaultValue: catalog.upgrades.get(upgradeId)?.label ?? upgradeId,
        }),
      equipment: (equipmentId) =>
        t(`equipmentItems:${equipmentId}`, {
          defaultValue: catalog.equipment.get(equipmentId)?.name ?? equipmentId,
        }),
      campaign: (campaignGroupId, type) => {
        const descriptor = campaignDescriptor(campaignGroupId, type)
        return descriptor ? fullLabel(descriptor) : campaignGroupId
      },
    }),
    [t, fullLabel, catalog]
  )
}
