import { storedPreference, useStoredPreference } from "@/shared/lib"

import { DEFAULT_RAID_SORT, isRaidSort } from "./raid-sort"
import type { RaidSort } from "./raid-sort"

/** Where this browser remembers the sort picked on Dailies > Raids. */
const RAID_SORT = storedPreference("dailies", "raidSort")

const parseRaidSort = (stored: unknown): RaidSort =>
  isRaidSort(stored) ? stored : DEFAULT_RAID_SORT

/**
 * The upgrade order on Today and Bonus Raids, remembered per browser (spec: daily-raids-today,
 * "Raid sort"). Picked on Dailies > Raids only.
 */
export function useRaidSort(): [RaidSort, (next: RaidSort) => void] {
  return useStoredPreference(RAID_SORT, parseRaidSort)
}
