import { apiClient, unwrap } from "@/shared/api"

import { defaultGuildRaidTokensView } from "../model/types"
import type { PlanningSettings } from "../model/types"

/** The schema says the Tokens view is always there; an API that predates it leaves it out, which reads as the
 *  default. */
function withTokensView(
  settings: Partial<Pick<PlanningSettings, "guildRaidTokens">> &
    Omit<PlanningSettings, "guildRaidTokens">
): PlanningSettings {
  return {
    ...settings,
    guildRaidTokens: settings.guildRaidTokens ?? defaultGuildRaidTokensView,
  }
}

/** The account's settings. */
export async function getPlanningSettings(
  signal?: AbortSignal
): Promise<PlanningSettings> {
  return withTokensView(
    await unwrap(apiClient().GET("/api/v1/settings", { signal }))
  )
}

export async function updatePlanningSettings(
  settings: PlanningSettings
): Promise<PlanningSettings> {
  return withTokensView(
    await unwrap(apiClient().PUT("/api/v1/settings", { body: settings }))
  )
}
