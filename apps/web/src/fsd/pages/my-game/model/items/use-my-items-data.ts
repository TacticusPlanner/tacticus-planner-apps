import { useMemo } from "react"
import type {
  CharacterStorageModel,
  EquipmentStorageModel,
} from "@workspace/game-catalog"

import { toughnessStandings } from "@/entities/unit"
import { combineReadStates } from "@/shared/lib"
import { toById, useCatalogDataset, usePlayerChunk } from "@/shared/local-data"
import { useUnitPowerContext } from "@/shared/unit-power"

import { defenceLean } from "./defence-lean"
import type { DefenceLean } from "./defence-lean"
import { loadoutScorer } from "./item-power"

import { buildOwnedItems } from "./owned-items"
import type { OwnedItems } from "./owned-items"
import { suggestItems } from "./suggestions"
import type { ItemSuggestions } from "./suggestions"

export type MyItemsData =
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  /** Signed in, but the roster and inventory have never synced. */
  | { status: "not-synced" }
  | {
      status: "ready"
      owned: OwnedItems<EquipmentStorageModel>
      suggestions: ItemSuggestions<EquipmentStorageModel>
      itemsById: ReadonlyMap<string, EquipmentStorageModel>
      charactersById: ReadonlyMap<string, CharacterStorageModel>
    }

/**
 * Everything the Items tabs read: the catalog's equipment and characters, and the synced roster and
 * inventory items, joined into one entry per owned item (`buildOwnedItems`), and what to equip with
 * the spares (`suggestItems`, which Reclaim also reads to keep the copies it hands out). Suggestions
 * rank spares by the power they add, and Defensive slots favour Armour or Health when a character
 * is short of it next to other characters; while the power data loads the tabs wait, and without it
 * (absent or failed to load) Suggestions falls back to rarity, level and chance.
 */
export function useMyItemsData(): MyItemsData {
  const read = combineReadStates(
    useCatalogDataset("equipment", toById),
    useCatalogDataset("characters", toById),
    usePlayerChunk("characters"),
    usePlayerChunk("inventory-items")
  )
  const ready = read.status === "ready" ? read.data : undefined
  const [itemsById, charactersById, syncedCharacters, inventory] = ready ?? []
  const powerRead = useUnitPowerContext()
  const powerContext = powerRead.status === "ready" ? powerRead.data : null

  const scorer = useMemo(
    () =>
      powerContext && syncedCharacters
        ? loadoutScorer(powerContext, syncedCharacters)
        : undefined,
    [powerContext, syncedCharacters]
  )

  const owned = useMemo(
    () =>
      itemsById && charactersById && syncedCharacters && inventory
        ? buildOwnedItems({
            catalogItems: itemsById,
            catalogCharacters: charactersById,
            syncedCharacters,
            inventory,
          })
        : undefined,
    [itemsById, charactersById, syncedCharacters, inventory]
  )

  // Each character's Health and Armour next to every character's, for Defensive items to favour
  // the one it is short of.
  const leans = useMemo(() => {
    if (!charactersById) return undefined
    const leansById = new Map<string, DefenceLean>()
    for (const [id, standing] of toughnessStandings([
      ...charactersById.values(),
    ])) {
      const lean = defenceLean(standing)
      if (lean) leansById.set(id, lean)
    }
    return leansById
  }, [charactersById])

  const suggestions = useMemo(
    () =>
      owned && itemsById
        ? suggestItems(owned, itemsById, scorer, leans)
        : undefined,
    [owned, itemsById, scorer, leans]
  )

  if (read.status === "loading" || powerRead.status === "loading")
    return { status: "loading" }
  if (read.status === "error") return { status: "error", retry: read.retry }
  if (!owned || !suggestions || !itemsById || !charactersById)
    return { status: "not-synced" }
  return { status: "ready", owned, suggestions, itemsById, charactersById }
}
