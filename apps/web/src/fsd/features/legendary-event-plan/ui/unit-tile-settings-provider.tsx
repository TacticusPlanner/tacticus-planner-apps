import { useCallback, useMemo } from "react"
import type { ReactNode } from "react"

import { UnitTileSettingsContext } from "@/entities/legendary-event"
import type { UnitTileSettings } from "@/entities/legendary-event"
import { readyData } from "@/shared/lib"
import { toById, useCatalogDataset } from "@/shared/local-data"

import { relicAmong } from "../model/unit-tile-preferences"
import { useUnitTileView } from "../model/use-unit-tile-view"

/**
 * Provides the account's unit tile view to every Legendary Event unit chip below it (the Legendary
 * Events pages provide it once), with the relic lookup read once from the equipment catalog rather
 * than per chip.
 */
export function UnitTileSettingsProvider({
  children,
}: {
  children: ReactNode
}) {
  const { view } = useUnitTileView()
  const equipment = readyData(useCatalogDataset("equipment", toById))
  const relicOf = useCallback(
    (equipmentIds: readonly string[]) =>
      equipment ? relicAmong(equipment, equipmentIds) : undefined,
    [equipment]
  )
  const value = useMemo<UnitTileSettings>(
    () => ({ view, relicOf }),
    [view, relicOf]
  )
  return (
    <UnitTileSettingsContext.Provider value={value}>
      {children}
    </UnitTileSettingsContext.Provider>
  )
}
