import { useCallback } from "react"

import { useCatalogDataset } from "@/shared/local-data"

import {
  buildNpcPortraitIndex,
  npcPortraitSrc,
} from "../lib/portrait-variation"

/**
 * A lookup of NPC portrait URLs by variation id, resolved as `NpcPortrait` resolves them (the
 * variation's own portrait, another variation's, then the playable character's); undefined when
 * none exists. For drawing many NPCs at once (a battle board), where a component per NPC won't do.
 */
export function useNpcPortraitSrc(): (
  variationId: string
) => string | undefined {
  const index = useCatalogDataset("npcs", buildNpcPortraitIndex)
  return useCallback(
    (variationId: string) => {
      const source =
        index.status === "ready" ? index.data.get(variationId) : undefined
      return (
        npcPortraitSrc(variationId) ??
        (source
          ? npcPortraitSrc(source.variationId, source.characterId)
          : undefined)
      )
    },
    [index]
  )
}
