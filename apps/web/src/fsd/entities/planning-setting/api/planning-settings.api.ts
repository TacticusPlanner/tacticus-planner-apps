import { apiClient, unwrap } from "@/shared/api"

import { defaultGuildRaidTokensView } from "../model/types"
import type { PlanningSettings } from "../model/types"

/** The account's settings. An API that predates the Tokens view leaves it out, which reads as the default. */
export async function getPlanningSettings(
  signal?: AbortSignal
): Promise<PlanningSettings> {
  // The schema says the view is always there; an older API still leaves it out.
  const settings: Partial<Pick<PlanningSettings, "guildRaidTokens">> &
    Omit<PlanningSettings, "guildRaidTokens"> = await unwrap(
    apiClient().GET("/api/v1/settings", { signal })
  )
  return {
    ...settings,
    guildRaidTokens: settings.guildRaidTokens ?? defaultGuildRaidTokensView,
  }
}

export function updatePlanningSettings(settings: PlanningSettings) {
  return unwrap(apiClient().PUT("/api/v1/settings", { body: settings }))
}
