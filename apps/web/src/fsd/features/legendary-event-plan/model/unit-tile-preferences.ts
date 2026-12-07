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
import type { PlanningSettings } from "@/entities/planning-setting"

type TileHidden = PlanningSettings["legendaryEventTileHidden"]

/** The account's name for each unit tile part in `legendaryEventTileHidden` (empty by default, so a
 *  tile shows everything until the player hides a part). */
const UNIT_TILE_SETTING_PART = {
  portrait: "Portrait",
  name: "Name",
  rarity: "Rarity",
  rank: "Rank",
  rankShading: "RankShading",
  activeAbility: "ActiveAbility",
  passiveAbility: "PassiveAbility",
  supportTraits: "SupportTraits",
  relic: "Relic",
} as const satisfies Record<UnitTilePart, TileHidden[number]>

/** A settings read cached before the tile parts were served has none. */
type CachedTileHidden = {
  legendaryEventTileHidden?: TileHidden | null
}

/** The unit tile view the account's settings describe. Both portrait and name hidden (only a
 *  hand-made request can store that) reads as the portrait shown. */
export function unitTileViewOf(settings: CachedTileHidden): UnitTileView {
  const hidden = new Set(settings.legendaryEventTileHidden ?? [])
  const view = Object.fromEntries(
    UNIT_TILE_PARTS.map((part) => [
      part,
      !hidden.has(UNIT_TILE_SETTING_PART[part]),
    ])
  ) as Record<UnitTilePart, boolean>
  return view.portrait || view.name
    ? view
    : { ...DEFAULT_UNIT_TILE_VIEW, ...view, portrait: true }
}

/** `settings` with `part` shown or hidden (see `withUnitTilePart`), every other setting kept. */
export function withUnitTileSetting(
  settings: PlanningSettings,
  part: UnitTilePart,
  shown: boolean
): PlanningSettings {
  const view = withUnitTilePart(unitTileViewOf(settings), part, shown)
  return {
    ...settings,
    legendaryEventTileHidden: UNIT_TILE_PARTS.filter(
      (entry) => !view[entry]
    ).map((entry) => UNIT_TILE_SETTING_PART[entry]),
  }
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
