import { useCallback, useId } from "react"
import { useTranslation } from "react-i18next"
import { X } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { ToggleGroup } from "@workspace/ui/components/toggle-group"

import {
  FILTER_CHIP_CLASS_NAME,
  FiltersControl,
  GroupByControl,
  HintedToggleGroupItem,
  PageToolbar,
  SearchField,
} from "@/shared/ui"

import {
  CLEARED_RECLAIM_PANEL,
  activeReclaimFilterCount,
} from "../../../model/items/reclaim-query"
import type {
  ReclaimGroup,
  ReclaimQuery,
} from "../../../model/items/reclaim-query"
import {
  FactionFilterField,
  RarityFilterField,
  SlotFilterField,
} from "../item-filter-fields"
import type { ItemFilterOption } from "../item-filter-fields"

/** The search writes the URL, so it waits for a pause in typing. */
const SEARCH_DELAY_MS = 200
const CHIPS = ["safe", "upgraded"] as const

type ToolbarProps = {
  query: ReclaimQuery
  update: (patch: Partial<ReclaimQuery>) => void
  factions: readonly ItemFilterOption[]
}

/** None first, as on every page's Group by. */
const GROUP_ORDER: readonly ReclaimGroup[] = ["none", "slot", "rarity"]

/**
 * The Reclaim tab's toolbar (ui-style-guide rule 2): an item search and Filters (Rarity, Slot and
 * Faction, as on Pieces), with Clear filters while either narrows the list; "Safe only" (on by
 * default) and "Upgraded only" in the Quick filters row; Group by (None / Slot / Rarity) in View.
 */
export function ReclaimToolbar({ query, update, factions }: ToolbarProps) {
  const { t } = useTranslation("myItems")
  const setSearch = useCallback((q: string) => update({ q }), [update])
  const labelId = useId()
  return (
    <PageToolbar
      chips={
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-muted-foreground" id={labelId}>
            {t("reclaim.toolbar.chipsLabel")}
          </span>
          <ToggleGroup
            aria-labelledby={labelId}
            className="shrink-0"
            onValueChange={(values) =>
              update({
                safe: values.includes("safe"),
                upgraded: values.includes("upgraded"),
              })
            }
            size="sm"
            spacing={1}
            type="multiple"
            value={CHIPS.filter((chip) => query[chip])}
            variant="outline"
          >
            {CHIPS.map((chip) => (
              <HintedToggleGroupItem
                className={FILTER_CHIP_CLASS_NAME}
                key={chip}
                value={chip}
              >
                {t(`reclaim.toolbar.${chip}`)}
              </HintedToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      }
      find={
        <div
          aria-label={t("reclaim.toolbar.label")}
          className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
          role="search"
        >
          <SearchField
            debounceMs={SEARCH_DELAY_MS}
            label={t("reclaim.toolbar.search")}
            onChange={setSearch}
            testId="items-reclaim-search"
            value={query.q}
          />
          <FiltersControl
            count={activeReclaimFilterCount(query)}
            onClear={() => update(CLEARED_RECLAIM_PANEL)}
            size="compact"
            testId="items-reclaim-filters"
          >
            <div className="grid gap-3">
              <RarityFilterField
                onChange={(rarity) => update({ rarity })}
                testId="items-reclaim-rarity-filter"
                value={query.rarity}
              />
              <SlotFilterField
                onChange={(slot) => update({ slot })}
                testId="items-reclaim-slot-filter"
                value={query.slot}
              />
              <FactionFilterField
                onChange={(faction) => update({ faction })}
                options={factions}
                testId="items-reclaim-faction-filter"
                value={query.faction}
              />
            </div>
          </FiltersControl>
          {activeReclaimFilterCount(query) > 0 ? (
            <Button
              onClick={() => update({ q: "", ...CLEARED_RECLAIM_PANEL })}
              variant="ghost"
            >
              <X aria-hidden />
              {t("reclaim.toolbar.clearFilters")}
            </Button>
          ) : query.q.trim() === "" ? null : (
            <Button onClick={() => update({ q: "" })} variant="ghost">
              <X aria-hidden />
              {t("reclaim.noMatch.clearSearch")}
            </Button>
          )}
        </div>
      }
      testId="items-reclaim-toolbar"
      view={
        <GroupByControl
          onValueChange={(group) => update({ group })}
          options={GROUP_ORDER.map((group) => ({
            value: group,
            label: t(`filters.groups.${group}`),
          }))}
          testId="items-reclaim-group-by"
          value={query.group}
        />
      }
      viewTestId="items-reclaim-view"
    />
  )
}
