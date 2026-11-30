import type { EquipmentStorageModel } from "@workspace/game-catalog"

/** The character a relic's values are shown for: `preferred` when it can wear the relic, else the
 *  first character in the catalog that can. */
export function relicAbilityUnit(
  relic: Pick<EquipmentStorageModel, "allowedUnits">,
  characters: ReadonlyMap<string, { faction: string }>,
  preferred?: string
): { id: string; faction: string } | undefined {
  const allowed: readonly string[] = relic.allowedUnits
  const ids = [
    ...(preferred && allowed.includes(preferred) ? [preferred] : []),
    ...allowed,
  ]
  for (const id of ids) {
    const character = characters.get(id)
    if (character) return { id, faction: character.faction }
  }
  return undefined
}
