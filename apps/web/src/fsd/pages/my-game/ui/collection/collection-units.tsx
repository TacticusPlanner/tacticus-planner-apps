import { Eye, EyeOff, X } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { unitLibraryPath, UnitTile } from "@/entities/unit"
import type { UnitKind } from "@/entities/unit"
import { EmptyState } from "@/shared/ui"

import type {
  CollectionFactionGroup,
  CollectionListedUnit,
  CollectionTierSection,
  CollectionView,
} from "../../model/collection-view"
import type { CollectionSelection } from "../../model/collection-selection"
import {
  CollectionRoster,
  CollectionRosterList,
  CollectionRosterTiers,
} from "./collection-roster"
import { FactionHeader } from "./faction-header"
import { SelectableUnit } from "./selectable-unit"
import { TierSection } from "./tier-section"

// Equal-width faction cards that add a column as the window widens; rows stretch so cards in a row
// share one height. Inside a card, fixed unit slots (5 on mobile, 7 on desktop) line portraits up
// across cards - no current faction has more than seven units, so each fits one desktop row.
const factionGrid =
  "grid items-stretch gap-2.5 sm:gap-3 grid-cols-[repeat(auto-fill,minmax(min(30rem,100%),1fr))]"
const unitSlots =
  "grid grid-cols-5 gap-x-1.5 gap-y-3 px-2 pt-3 pb-2.5 md:grid-cols-7"
// Without faction groups: one card of slots about as wide as a faction card's; a tier section is
// such a card under its header.
const flowingSlots =
  "grid gap-x-1.5 gap-y-3 px-2 pt-3 pb-2.5 [grid-template-columns:repeat(auto-fill,minmax(4.25rem,1fr))]"
const ungroupedSlots = `${flowingSlots} rounded-lg border bg-card`

/**
 * The listed units as the applied grouping lays them out: faction groups, tier sections or one
 * list across factions, each in the Cards or Roster view.
 */
export function CollectionUnits({
  view,
  showOwned,
  alwaysSelectable,
  origins,
  selection,
}: {
  view: CollectionView
  showOwned: boolean
  /** The desktop Roster: every row carries its checkbox, with no select mode. */
  alwaysSelectable: boolean
  origins: Record<UnitKind, unknown>
  selection: CollectionSelection
}) {
  const roster = view.query.view === "roster"
  switch (view.query.group) {
    case "tier":
      return roster ? (
        <CollectionRosterTiers
          alwaysSelectable={alwaysSelectable}
          sections={view.tiers}
          origins={origins}
          selection={selection}
        />
      ) : (
        <TierCards
          sections={view.tiers}
          origins={origins}
          selection={selection}
        />
      )
    case "none":
      return roster ? (
        <CollectionRosterList
          alwaysSelectable={alwaysSelectable}
          units={view.units}
          origins={origins}
          selection={selection}
        />
      ) : (
        <UngroupedCards
          units={view.units}
          origins={origins}
          selection={selection}
        />
      )
    case "faction":
      return roster ? (
        <CollectionRoster
          alwaysSelectable={alwaysSelectable}
          groups={view.groups}
          showOwned={showOwned}
          origins={origins}
          selection={selection}
        />
      ) : (
        <div className={factionGrid}>
          {view.groups.map((group) => (
            <FactionGroupCard
              key={group.factionId}
              group={group}
              showOwned={showOwned}
              origins={origins}
              selection={selection}
            />
          ))}
        </div>
      )
  }
}

/** Shown instead of a blank area when the search and filters match no unit. */
export function NoMatches({ onClear }: { onClear: () => void }) {
  const { t } = useTranslation("common")

  return (
    <EmptyState
      actions={
        <Button variant="outline" onClick={onClear}>
          <X aria-hidden />
          {t("myGame.collection.toolbar.clearFilters")}
        </Button>
      }
      description={t("myGame.collection.empty.body")}
      testId="collection-empty"
      title={t("myGame.collection.empty.title")}
      variant="no-match"
    />
  )
}

/** Shown when units match but Hide unowned hides all of them, so turning it off is the way out. */
export function AllHidden({
  filtered,
  onClear,
  onShowUnowned,
}: {
  filtered: boolean
  onClear: () => void
  onShowUnowned: () => void
}) {
  const { t } = useTranslation("common")

  return (
    <EmptyState
      actions={
        <>
          <Button variant="outline" onClick={onShowUnowned}>
            <Eye aria-hidden />
            {t("myGame.collection.empty.showUnowned")}
          </Button>
          {filtered ? (
            <Button variant="outline" onClick={onClear}>
              <X aria-hidden />
              {t("myGame.collection.toolbar.clearFilters")}
            </Button>
          ) : null}
        </>
      }
      description={t("myGame.collection.empty.hiddenBody")}
      icon={EyeOff}
      testId="collection-all-hidden"
      title={t("myGame.collection.empty.hiddenTitle")}
      variant="no-match"
    />
  )
}

/** The Cards view without faction groups: one grid of tiles, each showing its faction. */
function UngroupedCards({
  units,
  origins,
  selection,
}: {
  units: readonly CollectionListedUnit[]
  origins: Record<UnitKind, unknown>
  selection: CollectionSelection
}) {
  return (
    <ul className={ungroupedSlots} data-testid="collection-ungrouped">
      <ListedTiles units={units} origins={origins} selection={selection} />
    </ul>
  )
}

/** The Cards view in tier sections: one full-width card per tier, its tiles showing their faction. */
function TierCards({
  sections,
  origins,
  selection,
}: {
  sections: readonly CollectionTierSection[]
  origins: Record<UnitKind, unknown>
  selection: CollectionSelection
}) {
  return (
    <div className="flex flex-col gap-2.5 sm:gap-3">
      {sections.map((section) => (
        <TierSection
          key={section.id}
          section={section}
          testId="collection-tier-group"
        >
          <ul className={flowingSlots}>
            <ListedTiles
              units={section.units}
              origins={origins}
              selection={selection}
            />
          </ul>
        </TierSection>
      ))}
    </div>
  )
}

/** The tiles of a list across factions, each showing its faction. */
function ListedTiles({
  units,
  origins,
  selection,
}: {
  units: readonly CollectionListedUnit[]
  origins: Record<UnitKind, unknown>
  selection: CollectionSelection
}) {
  return (
    <>
      {units.map(({ unit, factionId, factionName }) => (
        <li key={`${unit.kind}:${unit.unitId}`} className="min-w-0">
          <SelectableUnit unit={unit} selection={selection}>
            <UnitTile
              unit={unit}
              faction={{ id: factionId, name: factionName }}
              link={{
                to: unitLibraryPath(unit.kind, unit.unitId),
                state: origins[unit.kind],
              }}
              testId={
                unit.data.state === "owned"
                  ? "collection-owned-tile"
                  : "collection-unowned-tile"
              }
            />
          </SelectableUnit>
        </li>
      ))}
    </>
  )
}

function FactionGroupCard({
  group,
  showOwned,
  origins,
  selection,
}: {
  group: CollectionFactionGroup
  showOwned: boolean
  origins: Record<UnitKind, unknown>
  selection: CollectionSelection
}) {
  return (
    <section
      aria-label={group.factionName}
      className="flex flex-col overflow-hidden rounded-lg border bg-card"
      data-testid="collection-faction-group"
      data-faction={group.factionId}
    >
      <FactionHeader group={group} showOwned={showOwned} />
      <ul className={unitSlots}>
        {group.units.map((unit) => (
          <li key={unit.unitId} className="min-w-0">
            <SelectableUnit unit={unit} selection={selection}>
              <UnitTile
                unit={unit}
                link={{
                  to: unitLibraryPath(unit.kind, unit.unitId),
                  state: origins[unit.kind],
                }}
                testId={
                  unit.data.state === "owned"
                    ? "collection-owned-tile"
                    : "collection-unowned-tile"
                }
              />
            </SelectableUnit>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Placeholder faction cards while the catalog loads; static under reduced motion. */
export function CollectionSkeleton() {
  const { t } = useTranslation("common")

  return (
    <div className="space-y-6" data-testid="collection-loading">
      <p className="sr-only" role="status">
        {t("myGame.collection.loading")}
      </p>
      <div className={factionGrid} aria-busy="true">
        {Array.from({ length: 6 }, (_, card) => (
          <div key={card} className="overflow-hidden rounded-lg border bg-card">
            <Skeleton className="h-7.5 rounded-none motion-reduce:animate-none" />
            <div className={unitSlots}>
              {Array.from({ length: 5 }, (_, slot) => (
                <div key={slot} className="flex flex-col items-center gap-2">
                  <Skeleton className="aspect-square w-full max-w-18 rounded-full motion-reduce:animate-none" />
                  <Skeleton className="h-3 w-4/5 rounded-sm motion-reduce:animate-none" />
                  <Skeleton className="h-5 w-full rounded-sm motion-reduce:animate-none" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
