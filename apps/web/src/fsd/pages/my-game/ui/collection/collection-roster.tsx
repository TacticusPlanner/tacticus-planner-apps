import { useState } from "react"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { cn } from "@workspace/ui/lib/utils"

import { unitLibraryPath, UnitRosterRow } from "@/entities/unit"
import type { UnitFaction, UnitKind, UnitTileUnit } from "@/entities/unit"

import type { CollectionSelection } from "../../model/collection-selection"
import type {
  CollectionFactionGroup,
  CollectionListedUnit,
  CollectionTierSection,
} from "../../model/collection-view"
import { FactionHeader } from "./faction-header"
import { SelectableUnit } from "./selectable-unit"
import { TierSection } from "./tier-section"

// Faction sections flow in equal columns at least 420px wide (the full width when narrower), with
// the same gaps as the Cards grid.
const sectionGrid =
  "grid items-start gap-2.5 sm:gap-3 grid-cols-[repeat(auto-fill,minmax(min(26.25rem,100%),1fr))]"

// Every row draws its bottom divider; this covers the dividers of the bottom row, which in a
// multi-column list is more than the last item. It sits on the list's 4px bottom padding edge.
const hideBottomDivider =
  "relative after:absolute after:inset-x-0 after:bottom-1 after:h-px after:bg-card"

/**
 * The Roster view: the same faction groups as the Cards view, each unit a dense row. On desktop a
 * row is a link to the unit's Library page; on mobile it expands in place, one row at a time, and
 * the expanded row holds the link.
 */
export function CollectionRoster({
  groups,
  showOwned,
  origins,
  selection,
  alwaysSelectable = false,
}: {
  groups: readonly CollectionFactionGroup[]
  showOwned: boolean
  origins: Record<UnitKind, unknown>
  selection?: CollectionSelection
  /** Desktop: every row carries its checkbox, with no select mode (see `SelectableUnit`). */
  alwaysSelectable?: boolean
}) {
  const row = useRosterRow(
    groups.flatMap((group) => group.units),
    origins,
    selection,
    alwaysSelectable
  )

  return (
    <div className={sectionGrid}>
      {groups.map((group) => (
        <section
          key={group.factionId}
          aria-label={group.factionName}
          className="flex flex-col overflow-hidden rounded-lg border bg-card"
          data-testid="collection-roster-section"
          data-faction={group.factionId}
        >
          <FactionHeader group={group} showOwned={showOwned} />
          <ul className={cn("flex flex-col p-1", hideBottomDivider)}>
            {group.units.map((unit) => row(unit))}
          </ul>
        </section>
      ))}
    </div>
  )
}

/**
 * The Roster view without faction groups: one card of rows flowing in equal columns, left to right
 * then down, so reading, DOM and keyboard order agree. Each row shows its faction.
 */
export function CollectionRosterList({
  units,
  origins,
  selection,
  alwaysSelectable = false,
}: {
  units: readonly CollectionListedUnit[]
  origins: Record<UnitKind, unknown>
  selection?: CollectionSelection
  /** Desktop: every row carries its checkbox, with no select mode (see `SelectableUnit`). */
  alwaysSelectable?: boolean
}) {
  const row = useRosterRow(
    units.map((entry) => entry.unit),
    origins,
    selection,
    alwaysSelectable
  )

  return (
    <ul
      className={cn(ungroupedRows, hideBottomDivider)}
      data-testid="collection-ungrouped"
    >
      {units.map(({ unit, factionId, factionName }) =>
        row(unit, { id: factionId, name: factionName })
      )}
    </ul>
  )
}

const flowingRows =
  "grid gap-x-3 px-1 py-1 [grid-template-columns:repeat(auto-fill,minmax(min(26.25rem,100%),1fr))]"
const ungroupedRows = cn(flowingRows, "rounded-lg border bg-card")

/**
 * The Roster view in tier sections: one full-width card per tier, its rows flowing in equal columns
 * like the ungrouped list, each row showing its faction. One row stays expanded across sections.
 */
export function CollectionRosterTiers({
  sections,
  origins,
  selection,
  alwaysSelectable = false,
}: {
  sections: readonly CollectionTierSection[]
  origins: Record<UnitKind, unknown>
  selection?: CollectionSelection
  /** Desktop: every row carries its checkbox, with no select mode (see `SelectableUnit`). */
  alwaysSelectable?: boolean
}) {
  const row = useRosterRow(
    sections.flatMap((section) => section.units.map((entry) => entry.unit)),
    origins,
    selection,
    alwaysSelectable
  )

  return (
    <div className="flex flex-col gap-2.5 sm:gap-3">
      {sections.map((section) => (
        <TierSection
          key={section.id}
          section={section}
          testId="collection-roster-tier"
        >
          <ul className={cn(flowingRows, hideBottomDivider)}>
            {section.units.map(({ unit, factionId, factionName }) =>
              row(unit, { id: factionId, name: factionName })
            )}
          </ul>
        </TierSection>
      ))}
    </div>
  )
}

const rowKey = (unit: UnitTileUnit) => `${unit.kind}:${unit.unitId}`

/**
 * Renders one roster row as a list item: a link on desktop, an expandable row on mobile where the
 * list keeps a single expanded row. A row that leaves the list closes, so it does not come back open.
 */
function useRosterRow(
  units: readonly UnitTileUnit[],
  origins: Record<UnitKind, unknown>,
  selection: CollectionSelection | undefined,
  alwaysSelectable: boolean
) {
  const isMobile = useIsMobile()
  const [expandedId, setExpandedId] = useState<string | null>(null)
  if (
    expandedId !== null &&
    units.every((unit) => !(rowKey(unit) === expandedId))
  ) {
    setExpandedId(null)
  }

  return (unit: UnitTileUnit, faction?: UnitFaction) => {
    const key = rowKey(unit)
    return (
      <li key={key} className="min-w-0 border-b">
        <SelectableUnit
          checkbox={alwaysSelectable && !isMobile}
          selection={selection}
          unit={unit}
        >
          <UnitRosterRow
            unit={unit}
            faction={faction}
            link={{
              to: unitLibraryPath(unit.kind, unit.unitId),
              state: origins[unit.kind],
            }}
            form={isMobile ? "expandable" : "link"}
            expanded={expandedId === key}
            onToggle={() =>
              setExpandedId((open) => (open === key ? null : key))
            }
            testId={
              unit.data.state === "owned"
                ? "collection-owned-row"
                : "collection-unowned-row"
            }
          />
        </SelectableUnit>
      </li>
    )
  }
}
