import { useCallback, useMemo } from "react"

import { useStoredPlanRaidSettings } from "@/entities/planning-setting"
import type { PlanRaidSettings } from "@/entities/planning-setting"
import { useAnalyticsActions } from "@/shared/analytics"

import { useRaidsFilters } from "../raids-filters/use-raids-filters"
import {
  CE_NODE_CAMPAIGN_TYPES,
  isCeNodesOnly,
  visitOptions,
  planChipsOn,
  quickFilterCopy,
} from "./today-quick-filters"
import type {
  TodayQuickFilter,
  TodayQuickFilterOptions,
} from "./today-quick-filters"
import { setVisitRaidOptions, useVisitRaidOptions } from "./visit-raid-options"

export type TodayQuickFilters = {
  /** The chips that are on. */
  value: TodayQuickFilter[]
  onChange: (next: readonly TodayQuickFilter[]) => void
  /** The account's settings: each chip offers the opposite of its one. */
  account: PlanRaidSettings
  /** What Raids and Plan › Schedule plan with (stable until a setting or chip changes). */
  options: TodayQuickFilterOptions
}

/**
 * Today's quick filters, shared with the HSE and HRE tabs and Plan › Schedule. Fewer raids, Combine
 * goals and Raidable only are account settings (Planning settings); their chips switch them to the
 * opposite for this visit only, without saving. "CE nodes only" is a shortcut to the Raids Filters:
 * it is on while their locations are exactly Standard and Extremis (the campaign event tracks),
 * turning it on sets those locations and turning it off clears the locations.
 */
export function useTodayQuickFilters(): TodayQuickFilters {
  const { captureEvent } = useAnalyticsActions()
  const { raid: account } = useStoredPlanRaidSettings()
  const visit = useVisitRaidOptions()
  const [raidsFilters, setRaidsFilters] = useRaidsFilters()
  const ceNodesOnly = isCeNodesOnly(raidsFilters.campaignTypes)
  const options = useMemo(() => ({ ...account, ...visit }), [account, visit])
  const value = useMemo(
    (): TodayQuickFilter[] => [
      ...planChipsOn(account, options),
      ...(ceNodesOnly ? (["ceNodesOnly"] as const) : []),
    ],
    [account, options, ceNodesOnly]
  )
  const onChange = useCallback(
    (next: readonly TodayQuickFilter[]) => {
      const changed = [
        ...next.filter((quick) => !value.includes(quick)),
        ...value.filter((quick) => !next.includes(quick)),
      ]
      for (const quick of changed) {
        captureEvent({
          type: "daily_raids_plan_option_toggled",
          option: quickFilterCopy(quick, account),
          isOn: next.includes(quick),
        })
      }
      if (changed.some((quick) => quick !== "ceNodesOnly")) {
        setVisitRaidOptions(visitOptions(account, next))
      }
      if (changed.includes("ceNodesOnly")) {
        setRaidsFilters({
          ...raidsFilters,
          campaignTypes: next.includes("ceNodesOnly")
            ? [...CE_NODE_CAMPAIGN_TYPES]
            : [],
        })
      }
    },
    [account, captureEvent, raidsFilters, setRaidsFilters, value]
  )
  return { value, onChange, account, options }
}
