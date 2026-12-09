import { legendaryEventCurrencyIcon } from "@workspace/game-catalog"

import { toById, useCatalogDataset } from "@/shared/local-data"

/**
 * The event's currency icon: the featured character's faction currency (Oaths for Lysander), or
 * `undefined` while the characters load or when the datamine has no icon for it (the run status
 * then draws a generic coin).
 */
export function useEventCurrencyIcon(eventId: string): string | undefined {
  const characters = useCatalogDataset("characters", toById)
  const faction =
    characters.status === "ready"
      ? characters.data.get(eventId)?.faction
      : undefined
  return legendaryEventCurrencyIcon(faction)
}
