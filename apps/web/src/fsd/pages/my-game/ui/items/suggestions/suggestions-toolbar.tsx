import { useCallback } from "react"
import { useTranslation } from "react-i18next"
import { X } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Switch } from "@workspace/ui/components/switch"

import {
  FilterField,
  FiltersControl,
  PageToolbar,
  SearchField,
} from "@/shared/ui"

import {
  CLEARED_SUGGESTIONS_PANEL,
  DEFAULT_SUGGESTIONS_QUERY,
  activeSuggestionsFilterCount,
} from "../../../model/items/suggestions-query"
import type { SuggestionsQuery } from "../../../model/items/suggestions-query"
import {
  FactionFilterField,
  RarityFilterField,
  SlotFilterField,
} from "../item-filter-fields"
import type { ItemFilterOption } from "../item-filter-fields"

/** The search writes the URL, so it waits for a pause in typing. */
const SEARCH_DELAY_MS = 200

/** The Filters panel's switches, in order: each a query flag and its label key. */
const SWITCHES = [
  { key: "empty", label: "suggestions.toolbar.empty" },
  { key: "locked", label: "suggestions.toolbar.locked" },
] as const

type ToolbarProps = {
  query: SuggestionsQuery
  update: (patch: Partial<SuggestionsQuery>) => void
  factions: readonly ItemFilterOption[]
  /** Sits after the search, before Filters (the "How suggestions work" hint). */
  info?: React.ReactNode
}

/**
 * The Suggestions tab's toolbar (ui-style-guide rule 2). Find: a character search and Filters
 * ("Empty slots only" and "Show locked slots" switches, both off by default, then Faction, and the
 * suggested item's Slot and Rarity), then Clear filters while anything differs from the defaults.
 * Nothing to switch in View.
 */
export function SuggestionsToolbar({
  query,
  update,
  factions,
  info,
}: ToolbarProps) {
  const { t } = useTranslation("myItems")
  const setSearch = useCallback((q: string) => update({ q }), [update])
  const count = activeSuggestionsFilterCount(query)
  const checked = { empty: query.empty, locked: !query.unlocked }

  return (
    <PageToolbar
      find={
        <div
          aria-label={t("suggestions.toolbar.label")}
          className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
          data-testid="items-suggestions-find"
          role="search"
        >
          <SearchField
            debounceMs={SEARCH_DELAY_MS}
            label={t("suggestions.toolbar.search")}
            onChange={setSearch}
            testId="items-suggestions-search"
            value={query.q}
          />
          <FiltersControl
            count={count}
            onClear={() => update(CLEARED_SUGGESTIONS_PANEL)}
            size="compact"
            testId="items-suggestions-filters"
          >
            {SWITCHES.map(({ key, label }) => (
              <FilterField inline key={key} label={t(label)}>
                {({ id }) => (
                  <Switch
                    checked={checked[key]}
                    data-testid={`items-suggestions-${key}`}
                    id={id}
                    onCheckedChange={(on) =>
                      update(
                        key === "empty" ? { empty: on } : { unlocked: !on }
                      )
                    }
                  />
                )}
              </FilterField>
            ))}
            <FactionFilterField
              onChange={(faction) => update({ faction })}
              options={factions}
              testId="items-suggestions-faction-filter"
              value={query.faction}
            />
            <SlotFilterField
              onChange={(slot) => update({ slot })}
              testId="items-suggestions-slot-filter"
              value={query.slot}
            />
            <RarityFilterField
              onChange={(rarity) => update({ rarity })}
              testId="items-suggestions-rarity-filter"
              value={query.rarity}
            />
          </FiltersControl>
          {info}
          {query.q.trim() !== "" || count > 0 ? (
            <Button
              onClick={() =>
                update({
                  ...CLEARED_SUGGESTIONS_PANEL,
                  q: DEFAULT_SUGGESTIONS_QUERY.q,
                })
              }
              variant="ghost"
            >
              <X aria-hidden />
              {t("suggestions.toolbar.clearFilters")}
            </Button>
          ) : null}
        </div>
      }
      testId="items-suggestions-toolbar"
    />
  )
}
