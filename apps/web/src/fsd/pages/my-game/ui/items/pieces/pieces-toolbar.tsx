import { useCallback } from "react"
import { useTranslation } from "react-i18next"
import { LayoutGrid, Table2, X } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Switch } from "@workspace/ui/components/switch"

import {
  EntityIcon,
  FilterField,
  FiltersControl,
  GroupByControl,
  MultiSelect,
  PageToolbar,
  SearchField,
  SegmentedControl,
} from "@/shared/ui"

import {
  CLEARED_PIECES_FILTERS,
  CLEARED_PIECES_PANEL,
  PIECES_LAYOUTS,
  activePiecesFilterCount,
  piecesQueryNarrows,
} from "../../../model/items/pieces-query"
import {
  FactionFilterField,
  RarityFilterField,
  SlotFilterField,
} from "../item-filter-fields"
import type { ItemFilterOption } from "../item-filter-fields"
import { portraitSrc } from "../portrait-src"
import type {
  PiecesGroup,
  PiecesLayout,
  PiecesQuery,
} from "../../../model/items/pieces-query"

/** The search writes the URL, so it waits for a pause in typing. */
const SEARCH_DELAY_MS = 200

const LAYOUT_ICONS: Record<PiecesLayout, LucideIcon> = {
  cards: LayoutGrid,
  table: Table2,
}

/** None first, as on every page's Group by. */
const GROUP_ORDER: readonly PiecesGroup[] = ["none", "slot", "rarity"]

export type PiecesFilterOptions = {
  factions: readonly ItemFilterOption[]
  characters: readonly ItemFilterOption[]
}

type ToolbarProps = {
  query: PiecesQuery
  update: (patch: Partial<PiecesQuery>) => void
  options: PiecesFilterOptions
}

const optionIcon = (src: string | undefined) => (
  <EntityIcon alt="" className="shrink-0" size="icon" src={src} />
)

/**
 * The Pieces tab's toolbar (ui-style-guide rule 2). Find: search, Filters ("Owned only", "Spares
 * only" and "Relics only" switches, then Rarity, Slot, Faction and Character, in a popover; a sheet on phones)
 * and, while anything narrows the list, Clear filters. View: Layout (Cards / Table) and Group by
 * (None / Slot / Rarity).
 */
export function PiecesToolbar({ query, update, options }: ToolbarProps) {
  const { t } = useTranslation(["myItems", "common"])
  const setSearch = useCallback((q: string) => update({ q }), [update])

  return (
    <PageToolbar
      find={
        <div
          aria-label={t("pieces.toolbar.label")}
          className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
          data-testid="items-pieces-find"
          role="search"
        >
          <SearchField
            debounceMs={SEARCH_DELAY_MS}
            label={t("pieces.toolbar.search")}
            onChange={setSearch}
            testId="items-pieces-search"
            value={query.q}
          />
          <FiltersControl
            count={activePiecesFilterCount(query)}
            onClear={() => update(CLEARED_PIECES_PANEL)}
            size="compact"
            testId="items-pieces-filters"
          >
            <PiecesFilterFields
              options={options}
              query={query}
              update={update}
            />
          </FiltersControl>
          {piecesQueryNarrows(query) ? (
            <Button
              onClick={() => update(CLEARED_PIECES_FILTERS)}
              variant="ghost"
            >
              <X aria-hidden />
              {t("pieces.toolbar.clearFilters")}
            </Button>
          ) : null}
        </div>
      }
      testId="items-pieces-toolbar"
      view={
        <>
          <SegmentedControl
            label={t("common:pageToolbar.layout")}
            onValueChange={(layout) => update({ layout })}
            options={PIECES_LAYOUTS.map((layout) => {
              const Icon = LAYOUT_ICONS[layout]
              return {
                value: layout,
                label: t(`pieces.toolbar.layouts.${layout}`),
                icon: <Icon aria-hidden />,
              }
            })}
            testId="items-pieces-layout"
            value={query.layout}
          />
          <GroupByControl
            onValueChange={(group) => update({ group })}
            options={GROUP_ORDER.map((group) => ({
              value: group,
              label: t(`filters.groups.${group}`),
            }))}
            testId="items-pieces-group-by"
            value={query.group}
          />
        </>
      }
      viewTestId="items-pieces-view"
    />
  )
}

const SWITCHES = ["owned", "spares", "relic"] as const

const SWITCH_LABELS = {
  owned: "pieces.toolbar.owned",
  spares: "pieces.toolbar.spares",
  relic: "pieces.toolbar.relics",
} as const

/** "Owned only", "Spares only" and "Relics only" switches, then Rarity, Slot, Faction and
 *  Character, several of each at once. */
function PiecesFilterFields({ query, update, options }: ToolbarProps) {
  const { t } = useTranslation("myItems")
  return (
    <div className="grid gap-3" data-testid="items-pieces-filter-fields">
      {SWITCHES.map((key) => (
        <FilterField inline key={key} label={t(SWITCH_LABELS[key])}>
          {({ id }) => (
            <Switch
              checked={query[key]}
              id={id}
              onCheckedChange={(checked) => update({ [key]: checked })}
            />
          )}
        </FilterField>
      ))}
      <RarityFilterField
        onChange={(rarity) => update({ rarity })}
        testId="items-pieces-rarity-filter"
        value={query.rarity}
      />
      <SlotFilterField
        onChange={(slot) => update({ slot })}
        testId="items-pieces-slot-filter"
        value={query.slot}
      />
      <FactionFilterField
        onChange={(faction) => update({ faction })}
        options={options.factions}
        testId="items-pieces-faction-filter"
        value={query.faction}
      />
      <FilterField icon="unitType" label={t("pieces.toolbar.character")}>
        <MultiSelect
          clearLabel={t("pieces.toolbar.clearCharacters")}
          data-testid="items-pieces-character-filter"
          label={t("pieces.toolbar.character")}
          onChange={(character) => update({ character })}
          options={options.characters.map((character) => ({
            value: character.id,
            label: character.name,
            icon: optionIcon(portraitSrc(character.id)),
          }))}
          placeholder={t("pieces.toolbar.allCharacters")}
          searchPlaceholder={t("pieces.toolbar.searchCharacters")}
          value={query.character}
        />
      </FilterField>
    </div>
  )
}
