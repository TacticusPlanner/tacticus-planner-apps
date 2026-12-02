import { useCallback, useMemo } from "react"

import { useRaidsFilters } from "../raids-filters/use-raids-filters"
import {
  CE_NODE_CAMPAIGN_TYPES,
  TODAY_QUICK_FILTERS,
  isCeNodesOnly,
  parseTodayQuickFilters,
  serializeTodayQuickFilters,
} from "./today-quick-filters"
import type { TodayQuickFilter } from "./today-quick-filters"
import {
  storedPreference,
  useStoredPreference,
  writePreference,
} from "@/shared/lib"

/** Where this browser remembers the chips, as a comma-separated list. */
const QUICK_FILTERS_PREFERENCE = storedPreference("dailies", "quickFilters")

const parseStored = (stored: unknown): TodayQuickFilter[] =>
  parseTodayQuickFilters(typeof stored === "string" ? stored : null)

/**
 * Today's quick filters (shared with the HSE and HRE tabs), remembered in this browser so they
 * survive navigating away and reloading. "CE nodes only" is a shortcut to the Raids Filters: it is
 * on while their locations are exactly Standard and Extremis (the campaign event tracks), turning
 * it on sets those locations and turning it off clears the locations.
 */
export function useTodayQuickFilters(): [
  TodayQuickFilter[],
  (next: readonly TodayQuickFilter[]) => void,
] {
  const [stored] = useStoredPreference(QUICK_FILTERS_PREFERENCE, parseStored)
  const [raidsFilters, setRaidsFilters] = useRaidsFilters()
  const ceNodesOnly = isCeNodesOnly(raidsFilters.campaignTypes)
  const filters = useMemo(
    () =>
      TODAY_QUICK_FILTERS.filter((quick) =>
        quick === "ceNodesOnly" ? ceNodesOnly : stored.includes(quick)
      ),
    [stored, ceNodesOnly]
  )
  const setFilters = useCallback(
    (next: readonly TodayQuickFilter[]) => {
      writePreference(
        QUICK_FILTERS_PREFERENCE,
        serializeTodayQuickFilters(next) ?? undefined
      )
      const nextCeNodesOnly = next.includes("ceNodesOnly")
      if (nextCeNodesOnly !== ceNodesOnly) {
        setRaidsFilters({
          ...raidsFilters,
          campaignTypes: nextCeNodesOnly ? [...CE_NODE_CAMPAIGN_TYPES] : [],
        })
      }
    },
    [ceNodesOnly, raidsFilters, setRaidsFilters]
  )
  return [filters, setFilters]
}
