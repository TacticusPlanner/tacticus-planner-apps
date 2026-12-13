import { unitLibraryPath, unitOriginState } from "@/entities/unit"
import type { UnitKind, UnitTileUnit } from "@/entities/unit"
import type { CollectionView } from "./collection-view"

/**
 * The history state each tile hands its unit page: Collection's order of the units of that kind, so
 * the page's prev/next walk Collection without stepping a character page onto a Machine of War.
 */
export function collectionOrigins(
  units: readonly UnitTileUnit[]
): Record<UnitKind, unknown> {
  const ids = (kind: UnitKind) =>
    units.filter((unit) => unit.kind === kind).map((unit) => unit.unitId)
  return {
    character: unitOriginState({ kind: "collection", ids: ids("character") }),
    mow: unitOriginState({ kind: "collection", ids: ids("mow") }),
  }
}

/** Where a listed unit leads: its Library page, carrying the list's order. Null origins (a roster
 *  shared by link) make tiles and rows plain, since the Library page shows the viewer's own unit. */
export function collectionUnitLink(
  unit: UnitTileUnit,
  origins: CollectionOrigins
): { to: string; state: unknown } | undefined {
  if (origins === null) return undefined
  return {
    to: unitLibraryPath(unit.kind, unit.unitId),
    state: origins[unit.kind],
  }
}

/** Per kind history state for unit links, or null for a list whose tiles do not link. */
export type CollectionOrigins = Record<UnitKind, unknown> | null

/** The units in the order the list shows them: faction group by faction group, tier section by
 *  tier section, or the one ungrouped list. */
export function listedUnits(view: CollectionView | undefined): UnitTileUnit[] {
  if (!view) return []
  switch (view.query.group) {
    case "faction":
      return view.groups.flatMap((group) => group.units)
    case "tier":
      return view.tiers.flatMap((section) =>
        section.units.map((entry) => entry.unit)
      )
    case "none":
      return view.units.map((entry) => entry.unit)
  }
}
