import { useCallback } from "react"
import { useTranslation } from "react-i18next"

import { toById, useCatalogDataset } from "../local-data"

/** A faction's name by id, in the current language (the id when the namespace doesn't know it). */
export function useFactionName() {
  const { t } = useTranslation("factions")
  return useCallback(
    (faction: string): string => t(faction, { defaultValue: faction }),
    [t]
  )
}

/**
 * A Character's or MoW's faction name, by unit id, for unit searches (`matchesUnitSearch`):
 * searching "Black" lists the Black Legion. Undefined for an id the catalog doesn't know (NPCs) or
 * while the datasets load.
 *
 * The resolver is referentially stable while the two datasets and the language are unchanged.
 */
export function useUnitFactionName() {
  const factionName = useFactionName()
  const characters = useCatalogDataset("characters", toById)
  const mows = useCatalogDataset("mows", toById)
  const charactersById =
    characters.status === "ready" ? characters.data : undefined
  const mowsById = mows.status === "ready" ? mows.data : undefined

  return useCallback(
    (unitId: string): string | undefined => {
      const faction = (charactersById?.get(unitId) ?? mowsById?.get(unitId))
        ?.faction
      return faction === undefined ? undefined : factionName(faction)
    },
    [factionName, charactersById, mowsById]
  )
}
