import { useCallback } from "react"

import { useAnalyticsActions } from "@/shared/analytics"

import type { RaidSort } from "./raid-sort"
import { useRaidSort } from "./use-raid-sort"

/**
 * The sort control's value and its pick: remembers the new sort on this browser and reports
 * `daily_raids_sort_changed`. Picking the current sort again does nothing.
 */
export function usePickRaidSort(): [RaidSort, (next: RaidSort) => void] {
  const [sort, setSort] = useRaidSort()
  const { captureEvent } = useAnalyticsActions()
  const pick = useCallback(
    (next: RaidSort) => {
      if (next === sort) return
      setSort(next)
      captureEvent({ type: "daily_raids_sort_changed", sort: next })
    },
    [sort, setSort, captureEvent]
  )
  return [sort, pick]
}
