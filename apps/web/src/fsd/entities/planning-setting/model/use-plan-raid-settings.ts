import { useMemo } from "react"
import { useIsAuthenticated } from "@azure/msal-react"
import { useQuery } from "@tanstack/react-query"
import type {
  CampaignBattleStorageModel,
  CampaignDefinitionStorageModel,
} from "@workspace/game-catalog"

import { planningSettingsQueries } from "../api/planning-settings.queries"
import { buildRaidLocationRules } from "./raid-location-rules"
import type { RaidLocationRules } from "./raid-location-rules"
import { hasPreference } from "./types"
import type { PlanningSettings } from "./types"

/** The account's on/off choices every raid plan follows, all off by default. */
export type PlanRaidSettings = {
  /** Raid order Combined: every goal's materials as one list, not goal by goal in priority order. */
  combineGoals: boolean
  /** Among locations tied on energy per item, only the ones that take the fewest raids. */
  fewerRaids: boolean
  /** Leave out battles that must be played by hand. */
  raidableOnly: boolean
}

const toPlanRaidSettings = (
  settings: Pick<PlanningSettings, "preferences">
): PlanRaidSettings => ({
  combineGoals: hasPreference(settings, "PlanCombineGoals"),
  fewerRaids: hasPreference(settings, "PlanFewerRaids"),
  raidableOnly: hasPreference(settings, "PlanRaidableOnly"),
})

const DEFAULTS = toPlanRaidSettings({ preferences: [] })

/**
 * The stored choices for a plan. `ready` is false while the settings load, so a plan can wait instead
 * of showing a date it then moves; a failed read is ready with the defaults.
 */
export function useStoredPlanRaidSettings(): {
  raid: PlanRaidSettings
  ready: boolean
} {
  const isAuthenticated = useIsAuthenticated()
  const query = useQuery({
    ...planningSettingsQueries.current(),
    enabled: isAuthenticated,
    select: toPlanRaidSettings,
  })
  return {
    raid: query.data ?? DEFAULTS,
    ready: !isAuthenticated || !query.isPending,
  }
}

const selectExcluded = (settings: PlanningSettings) =>
  settings.excludedRaidLocations

/**
 * The account's raid locations matrix as rules to mark the catalog with (`withLocationRules`), or
 * `null` while it allows everything. A settings read cached before the matrix existed allows all.
 */
export function useRaidLocationRules(
  battles: readonly CampaignBattleStorageModel[] | undefined,
  definitions: readonly CampaignDefinitionStorageModel[] | undefined
): RaidLocationRules | null {
  const isAuthenticated = useIsAuthenticated()
  const { data: excluded } = useQuery({
    ...planningSettingsQueries.current(),
    enabled: isAuthenticated,
    select: selectExcluded,
  })
  return useMemo(
    () => buildRaidLocationRules(excluded ?? [], battles, definitions),
    [excluded, battles, definitions]
  )
}
