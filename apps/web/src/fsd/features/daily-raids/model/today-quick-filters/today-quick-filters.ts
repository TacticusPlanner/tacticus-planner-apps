/** Today's quick filters, in display order (daily-raids-today spec: *Today quick filters*). */
export const TODAY_QUICK_FILTERS = [
  "fewerRaids",
  "combineGoals",
  "raidableOnly",
  "ceNodesOnly",
] as const
export type TodayQuickFilter = (typeof TODAY_QUICK_FILTERS)[number]

/** The engine options the quick filters switch on; both off is the default schedule. "Raidable only"
 *  has none: every plan reads that account setting itself (`farmableBattles`). Nor has "CE nodes
 *  only": it is a shortcut to the Raids Filters' locations (`use-today-quick-filters`). */
export type TodayQuickFilterOptions = {
  fewerRaids: boolean
  combineGoals: boolean
}

export const isTodayQuickFilter = (value: string): value is TodayQuickFilter =>
  (TODAY_QUICK_FILTERS as readonly string[]).includes(value)

/** The stored quick filters as a comma list: unknown values are dropped, display order kept. */
export function parseTodayQuickFilters(
  value: string | null
): TodayQuickFilter[] {
  const values = new Set((value ?? "").split(","))
  return TODAY_QUICK_FILTERS.filter((quick) => values.has(quick))
}

/** The chips this browser remembers. "Raidable only" is the account's and "CE nodes only" reads from
 *  the Raids Filters, so neither is stored here. */
const isDeviceQuickFilter = (quick: TodayQuickFilter): boolean =>
  quick !== "raidableOnly" && quick !== "ceNodesOnly"

/** The stored value for `filters`, or `null` when none of the remembered ones is on. */
export function serializeTodayQuickFilters(
  filters: readonly TodayQuickFilter[]
): string | null {
  const ordered = TODAY_QUICK_FILTERS.filter(
    (quick) => isDeviceQuickFilter(quick) && filters.includes(quick)
  )
  return ordered.length > 0 ? ordered.join(",") : null
}

export function todayQuickFilterOptions(
  filters: readonly TodayQuickFilter[]
): TodayQuickFilterOptions {
  return {
    fewerRaids: filters.includes("fewerRaids"),
    combineGoals: filters.includes("combineGoals"),
  }
}

/** The Raids Filters locations "CE nodes only" sets: the campaign event tracks. */
export const CE_NODE_CAMPAIGN_TYPES = ["Extremis", "Standard"] as const

/** "CE nodes only" is on while the Raids Filters' locations are exactly the campaign event tracks. */
export function isCeNodesOnly(campaignTypes: readonly string[]): boolean {
  return (
    campaignTypes.length === CE_NODE_CAMPAIGN_TYPES.length &&
    CE_NODE_CAMPAIGN_TYPES.every((type) => campaignTypes.includes(type))
  )
}
