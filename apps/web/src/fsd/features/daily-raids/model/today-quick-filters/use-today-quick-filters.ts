import { useCallback, useMemo } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "@workspace/ui/lib/toast"

import { usePlanRaidableOnly } from "@/entities/planning-setting"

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
 * it on sets those locations and turning it off clears the locations. "Raidable only" is the account
 * setting every plan follows (spec: plan-raidable-only): turning it on or off saves it there, and a
 * value an older version stored in this browser is ignored.
 */
export function useTodayQuickFilters(): [
  TodayQuickFilter[],
  (next: readonly TodayQuickFilter[]) => void,
] {
  const { t } = useTranslation("dailies")
  const [stored] = useStoredPreference(QUICK_FILTERS_PREFERENCE, parseStored)
  const { on: raidableOnly, setOn: setRaidableOnly } = usePlanRaidableOnly()
  const [raidsFilters, setRaidsFilters] = useRaidsFilters()
  const ceNodesOnly = isCeNodesOnly(raidsFilters.campaignTypes)
  const filters = useMemo(
    () =>
      TODAY_QUICK_FILTERS.filter((quick) => {
        if (quick === "ceNodesOnly") return ceNodesOnly
        if (quick === "raidableOnly") return raidableOnly
        return stored.includes(quick)
      }),
    [stored, ceNodesOnly, raidableOnly]
  )
  const setFilters = useCallback(
    (next: readonly TodayQuickFilter[]) => {
      writePreference(
        QUICK_FILTERS_PREFERENCE,
        serializeTodayQuickFilters(next) ?? undefined
      )
      const nextRaidableOnly = next.includes("raidableOnly")
      if (nextRaidableOnly !== raidableOnly) {
        setRaidableOnly(nextRaidableOnly).catch(() => {
          toast.error(t("quickFilters.saveFailed"))
        })
      }
      const nextCeNodesOnly = next.includes("ceNodesOnly")
      if (nextCeNodesOnly !== ceNodesOnly) {
        setRaidsFilters({
          ...raidsFilters,
          campaignTypes: nextCeNodesOnly ? [...CE_NODE_CAMPAIGN_TYPES] : [],
        })
      }
    },
    [
      ceNodesOnly,
      raidableOnly,
      raidsFilters,
      setRaidableOnly,
      setRaidsFilters,
      t,
    ]
  )
  return [filters, setFilters]
}
