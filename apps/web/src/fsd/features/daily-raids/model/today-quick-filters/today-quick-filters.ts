import type { PlanRaidSettings } from "@/entities/planning-setting"

/** The chips that switch an account planning setting to its opposite for this visit. */
const PLAN_CHIPS = ["fewerRaids", "combineGoals", "raidableOnly"] as const
export type PlanChip = (typeof PLAN_CHIPS)[number]

/** Today's quick filters, in display order (daily-raids-today spec: *Today quick filters*). */
export const TODAY_QUICK_FILTERS = [...PLAN_CHIPS, "ceNodesOnly"] as const
export type TodayQuickFilter = (typeof TODAY_QUICK_FILTERS)[number]

/** The raid settings a plan runs with: the account's, with the chips that are on applied. "CE nodes
 *  only" has none: it is a shortcut to the Raids Filters' locations (`use-today-quick-filters`). */
export type TodayQuickFilterOptions = PlanRaidSettings

export const isTodayQuickFilter = (value: string): value is TodayQuickFilter =>
  (TODAY_QUICK_FILTERS as readonly string[]).includes(value)

/** What a chip is named after: what turning it on does. A chip offers the opposite of the account's
 *  setting, so with goals combined by default it reads "By priority". */
const OPPOSITE_COPY = {
  fewerRaids: "tiedLocations",
  combineGoals: "byPriority",
  raidableOnly: "withManual",
} as const satisfies Record<PlanChip, string>
export type QuickFilterCopy =
  TodayQuickFilter | (typeof OPPOSITE_COPY)[PlanChip]

export function quickFilterCopy(
  quick: TodayQuickFilter,
  account: PlanRaidSettings
): QuickFilterCopy {
  return quick !== "ceNodesOnly" && account[quick]
    ? OPPOSITE_COPY[quick]
    : quick
}

/** The plan chips that are on: every setting this visit uses differently from the account. */
export function planChipsOn(
  account: PlanRaidSettings,
  options: PlanRaidSettings
): PlanChip[] {
  return PLAN_CHIPS.filter((chip) => options[chip] !== account[chip])
}

/** What `chips` change for this visit: the opposite of the account's value, for the ones that are on. */
export function visitOptions(
  account: PlanRaidSettings,
  chips: readonly TodayQuickFilter[]
): Partial<PlanRaidSettings> {
  return Object.fromEntries(
    PLAN_CHIPS.filter((chip) => chips.includes(chip)).map((chip) => [
      chip,
      !account[chip],
    ])
  )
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
