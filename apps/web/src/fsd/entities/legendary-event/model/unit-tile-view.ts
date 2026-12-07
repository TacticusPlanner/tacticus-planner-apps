import { createContext, useContext } from "react"
import type { Rarity } from "@workspace/game-domain"

/** The parts of a Legendary Event unit tile a player can show or hide (V1's "Unit tile view"), in
 *  the order the settings list them. */
export const UNIT_TILE_PARTS = [
  "portrait",
  "name",
  "rarity",
  "rank",
  "rankShading",
  "activeAbility",
  "passiveAbility",
  "supportTraits",
  "relic",
] as const

export type UnitTilePart = (typeof UNIT_TILE_PARTS)[number]

/** Which parts every Legendary Event unit tile shows. A tile always shows its portrait or its name. */
export type UnitTileView = Readonly<Record<UnitTilePart, boolean>>

/** Every part shown: the default, and what a signed-out player sees. */
export const DEFAULT_UNIT_TILE_VIEW: UnitTileView = {
  portrait: true,
  name: true,
  rarity: true,
  rank: true,
  rankShading: true,
  activeAbility: true,
  passiveAbility: true,
  supportTraits: true,
  relic: true,
}

/** `view` with `part` shown or hidden. Hiding the portrait or the name while the other is hidden
 *  shows the other again, so a tile never loses both. */
export function withUnitTilePart(
  view: UnitTileView,
  part: UnitTilePart,
  shown: boolean
): UnitTileView {
  const next = { ...view, [part]: shown }
  if (!next.portrait && !next.name) {
    return part === "portrait"
      ? { ...next, name: true }
      : { ...next, portrait: true }
  }
  return next
}

/** A relic a unit has equipped, as its tile shows it. */
export interface UnitTileRelic {
  id: string
  rarity?: Rarity
}

export interface UnitTileSettings {
  view: UnitTileView
  /** The relic among a unit's equipped item ids, if any. */
  relicOf: (equipmentIds: readonly string[]) => UnitTileRelic | undefined
}

// Without a provider (a chip outside the Legendary Events pages, a test) every part shows and no
// relic is known.
export const UnitTileSettingsContext = createContext<UnitTileSettings>({
  view: DEFAULT_UNIT_TILE_VIEW,
  relicOf: () => undefined,
})

/** The account's unit tile view, provided once for the Legendary Events pages. */
export function useUnitTileSettings(): UnitTileSettings {
  return useContext(UnitTileSettingsContext)
}
