import { useCallback, useMemo } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { LayoutGrid, List, X } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import type { LucideIcon } from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import {
  FiltersControl,
  GroupByControl,
  PageToolbar,
  SearchField,
  SegmentedControl,
  useViewPlacement,
  OwnedOnlyChip,
} from "@/shared/ui"

import type { Team } from "@/entities/team"

import { UnitFilterFields } from "@/features/unit-filters"
import type { UnitFilterOptions } from "@/features/unit-filters"
import {
  activeFilterCount,
  clearedPanelFilters,
  panelFilterCount,
  collectionFactionOrders,
  collectionLayouts,
  collectionSorts,
  isCollectionFactionOrder,
  isCollectionSort,
  isCollectionTierSort,
} from "../../model/collection-query"
import type {
  CollectionGrouping,
  CollectionLayout,
  CollectionQuery,
  CollectionQuickFilter,
} from "../../model/collection-query"
import type { QuickFilterAvailability } from "../../model/use-collection-view"

/** The search writes the URL, so it waits for a pause in typing. */
const SEARCH_DELAY_MS = 200
import { QuickFilterChips } from "./quick-filter-chips"

export interface CollectionToolbarProps {
  query: CollectionQuery
  update: (patch: Partial<CollectionQuery>) => void
  clear: () => void
  options: UnitFilterOptions
  rosterAvailable: boolean
  /** The player's teams, offered as the Team filter; none (a guest, or none saved) leaves it out. */
  teams: readonly Pick<Team, "id" | "name">[]
  /** Offers the Has goals filter: the player's goals have been read. */
  offerHasGoals?: boolean
  quickFilters: Record<CollectionQuickFilter, QuickFilterAvailability>
  /** How many units each quick filter would list, shown on its chip. */
  quickCounts?: Record<CollectionQuickFilter, number>
  /** Reads the quick filters' data again after it failed to load. */
  onRetry: () => void
  /** The page's other Find controls after Filters: Select units and Snapshots. */
  findActions?: ReactNode
  /** Leaves the quick filters out of the chip row (a roster shared by link: they read the viewer's
   *  own inventory, not the owner's). */
  hideQuickFilters?: boolean
}

/**
 * Collection's page toolbar (ui-style-guide rule 2). Find: search and the "Filters" button (badge =
 * active count); the chip row below starts with "Owned only", then the quick filters. View: Layout
 * (Cards / Roster), Group by (None / Faction / Tier), the faction order while grouped by faction,
 * and Sort, which mobile keeps in the View sheet.
 * Filters opens the shared `FiltersControl`: a form-width dialog on desktop, a bottom sheet on
 * mobile, with "Clear filters" and "Done" in its footer. The chips scroll sideways in one row.
 */
export function CollectionToolbar(props: CollectionToolbarProps) {
  const {
    query,
    update,
    clear,
    options,
    rosterAvailable,
    teams,
    offerHasGoals = false,
    quickFilters,
    quickCounts,
    onRetry,
    findActions,
    hideQuickFilters = false,
  } = props
  const { t } = useTranslation("common")
  const isMobile = useIsMobile()
  const setSearch = useCallback(
    (search: string) => update({ search }),
    [update]
  )
  const teamOptions = useMemo(
    () => teams.map((team) => ({ value: team.id, label: team.name })),
    [teams]
  )

  const ownedOnly = (
    <OwnedOnlyChip
      disabledReason={
        rosterAvailable
          ? undefined
          : t("myGame.collection.toolbar.hideUnownedNeedsRoster")
      }
      label={t("myGame.collection.toolbar.ownedOnly")}
      on={query.hideUnowned}
      onChange={(hideUnowned) => update({ hideUnowned })}
      size="sm"
      testId="owned-only-chip"
    />
  )

  return (
    <PageToolbar
      chips={
        hideQuickFilters ? (
          ownedOnly
        ) : (
          <QuickFilterChips
            value={query.quick}
            availability={quickFilters}
            counts={quickCounts}
            onChange={(quick) => update({ quick })}
            onRetry={onRetry}
            leading={ownedOnly}
          />
        )
      }
      find={
        <div
          className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
          role="search"
          aria-label={t("myGame.collection.toolbar.label")}
        >
          <SearchField
            debounceMs={SEARCH_DELAY_MS}
            label={t("myGame.collection.toolbar.search")}
            onChange={setSearch}
            value={query.search}
          />
          <FiltersControl
            count={panelFilterCount(query)}
            onClear={() => update(clearedPanelFilters)}
            size="form"
            testId="collection-filters"
          >
            <UnitFilterFields
              filters={query}
              update={update}
              options={options}
              rosterAvailable={rosterAvailable}
              teams={{
                options: teamOptions,
                value: query.teams,
                onChange: (next) => update({ teams: next }),
              }}
              hasGoals={
                offerHasGoals
                  ? {
                      value: query.hasGoals,
                      onChange: (hasGoals) => update({ hasGoals }),
                    }
                  : undefined
              }
              layout={isMobile ? "sheet" : "panel"}
            />
          </FiltersControl>
          {/* Clears everything that narrows the list (search, quick filter, panel filters); the
              panel's own "Clear filters" clears only its fields. */}
          {activeFilterCount(query) > 0 ? (
            <ClearFiltersButton onClick={clear} />
          ) : null}
          {findActions}
        </div>
      }
      testId="collection-toolbar"
      view={
        <>
          <LayoutControl query={query} update={update} />
          <GroupControl query={query} update={update} />
          {query.group === "faction" ? (
            <FactionOrderSelect query={query} update={update} />
          ) : null}
          <SortSelect query={query} update={update} />
        </>
      }
      viewTestId="collection-view-switch"
    />
  )
}

function SortSelect({
  query,
  update,
}: Pick<CollectionToolbarProps, "query" | "update">) {
  const { t } = useTranslation("common")
  const inSheet = useViewPlacement() === "sheet"
  return (
    <Select
      value={query.sort}
      onValueChange={(sort) => {
        if (isCollectionSort(sort)) update({ sort })
      }}
    >
      {/* A combobox is not named by its content, so the label carries the current sort too. */}
      <SelectTrigger
        className={inSheet ? "w-full" : "w-44"}
        aria-label={`${t("myGame.collection.toolbar.sort")}: ${t(`myGame.collection.toolbar.sortOptions.${query.sort}`)}`}
      >
        <span className="text-muted-foreground">
          {t("myGame.collection.toolbar.sort")}:
        </span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="start">
        {collectionSorts.map((sort) => (
          <SelectItem key={sort} value={sort}>
            {t(`myGame.collection.toolbar.sortOptions.${sort}`)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** The order of the faction groups: Release date (the game's order), Units unlocked or Faction
 *  power. Shown only while the units are grouped by faction. */
function FactionOrderSelect({
  query,
  update,
}: Pick<CollectionToolbarProps, "query" | "update">) {
  const { t } = useTranslation("common")
  const inSheet = useViewPlacement() === "sheet"
  return (
    <Select
      value={query.factionOrder}
      onValueChange={(factionOrder) => {
        if (isCollectionFactionOrder(factionOrder)) update({ factionOrder })
      }}
    >
      <SelectTrigger
        className={inSheet ? "w-full" : "w-56"}
        aria-label={`${t("myGame.collection.toolbar.factionOrder")}: ${t(`myGame.collection.toolbar.factionOrderOptions.${query.factionOrder}`)}`}
      >
        <span className="text-muted-foreground">
          {t("myGame.collection.toolbar.factionOrderShort")}:
        </span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="start">
        {collectionFactionOrders.map((order) => (
          <SelectItem key={order} value={order}>
            {t(`myGame.collection.toolbar.factionOrderOptions.${order}`)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function ClearFiltersButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation("common")
  return (
    <Button variant="ghost" onClick={onClick}>
      <X aria-hidden />
      {t("myGame.collection.toolbar.clearFilters")}
    </Button>
  )
}

const layoutIcons: Record<CollectionLayout, LucideIcon> = {
  cards: LayoutGrid,
  roster: List,
}

/** Layout: Cards / Roster, the shared labelled segmented control. */
function LayoutControl({
  query,
  update,
}: Pick<CollectionToolbarProps, "query" | "update">) {
  const { t } = useTranslation("common")
  return (
    <SegmentedControl
      label={t("pageToolbar.layout")}
      onValueChange={(view) => update({ view })}
      options={collectionLayouts.map((layout) => {
        const Icon = layoutIcons[layout]
        return {
          value: layout,
          label: t(`myGame.collection.toolbar.views.${layout}`),
          icon: <Icon aria-hidden />,
        }
      })}
      value={query.view}
    />
  )
}

/** None first, as on every page's Group by. */
const groupOrder: readonly CollectionGrouping[] = ["none", "faction", "tier"]

/**
 * Group by: None lists every unit together across factions; Faction groups them; Tier splits the
 * list into sections at each rarity's cap for the sort, so it is blocked under Shards and Power.
 */
function GroupControl({
  query,
  update,
}: Pick<CollectionToolbarProps, "query" | "update">) {
  const { t } = useTranslation("common")
  return (
    <GroupByControl
      onValueChange={(group) => update({ group })}
      options={groupOrder.map((group) =>
        group === "tier"
          ? {
              value: group,
              label: t("myGame.collection.toolbar.groupOptions.tier"),
              hint: t("myGame.collection.toolbar.groupHints.tier"),
              disabledReason: isCollectionTierSort(query.sort)
                ? undefined
                : t("myGame.collection.toolbar.tierNeedsSort"),
              testId: "collection-group-tier",
            }
          : {
              value: group,
              label: t(`myGame.collection.toolbar.groupOptions.${group}`),
            }
      )}
      testId="collection-group-by"
      value={query.group}
    />
  )
}
