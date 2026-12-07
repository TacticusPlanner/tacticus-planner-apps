import {
  DEFAULT_UNIT_TILE_VIEW,
  UNIT_TILE_PARTS,
  withUnitTilePart,
} from "@/entities/legendary-event"
import type {
  UnitTilePart,
  UnitTileRelic,
  UnitTileView,
} from "@/entities/legendary-event"
import { hasPreference, withPreference } from "@/entities/planning-setting"
import type {
  PlanningSettings,
  UserPreference,
} from "@/entities/planning-setting"

/** The account preference that hides each unit tile part (every one is off by default, so a tile
 *  shows everything until the player hides a part). */
const UNIT_TILE_HIDE_FLAG = {
  portrait: "LegendaryEventTileHidePortrait",
  name: "LegendaryEventTileHideName",
  rarity: "LegendaryEventTileHideRarity",
  rank: "LegendaryEventTileHideRank",
  rankShading: "LegendaryEventTileHideRankShading",
  activeAbility: "LegendaryEventTileHideActiveAbility",
  passiveAbility: "LegendaryEventTileHidePassiveAbility",
  supportTraits: "LegendaryEventTileHideSupportTraits",
  relic: "LegendaryEventTileHideRelic",
} as const satisfies Record<UnitTilePart, UserPreference>

/** The unit tile view the account's preferences describe. Both portrait and name hidden (only a
 *  hand-made request can store that) reads as the portrait shown. */
export function unitTileViewOf(
  settings: Pick<PlanningSettings, "preferences">
): UnitTileView {
  const view = Object.fromEntries(
    UNIT_TILE_PARTS.map((part) => [
      part,
      !hasPreference(settings, UNIT_TILE_HIDE_FLAG[part]),
    ])
  ) as Record<UnitTilePart, boolean>
  return view.portrait || view.name
    ? view
    : { ...DEFAULT_UNIT_TILE_VIEW, ...view, portrait: true }
}

/** `settings` with `part` shown or hidden (see `withUnitTilePart`), every other preference kept. */
export function withUnitTileSetting(
  settings: PlanningSettings,
  part: UnitTilePart,
  shown: boolean
): PlanningSettings {
  const view = withUnitTilePart(unitTileViewOf(settings), part, shown)
  return UNIT_TILE_PARTS.reduce(
    (next, entry) =>
      withPreference(next, UNIT_TILE_HIDE_FLAG[entry], !view[entry]),
    settings
  )
}

/** The catalog fields a relic lookup reads. */
export interface RelicCatalogItem {
  id: string
  isRelic: boolean
  rarity?: UnitTileRelic["rarity"]
}

/** The first relic among `equipmentIds` (a unit equips at most one), or undefined. */
export function relicAmong(
  equipmentById: ReadonlyMap<string, RelicCatalogItem>,
  equipmentIds: readonly string[]
): UnitTileRelic | undefined {
  for (const id of equipmentIds) {
    const item = equipmentById.get(id)
    if (item?.isRelic) return { id: item.id, rarity: item.rarity }
  }
  return undefined
}
