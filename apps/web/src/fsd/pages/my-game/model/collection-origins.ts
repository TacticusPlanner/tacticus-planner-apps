import { unitOriginState } from "@/entities/unit"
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
