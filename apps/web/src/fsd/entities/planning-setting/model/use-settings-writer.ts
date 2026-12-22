import { useMutation, useQueryClient } from "@tanstack/react-query"

import { updatePlanningSettings } from "../api/planning-settings.api"
import { planningSettingsQueries } from "../api/planning-settings.queries"
import type { PlanningSettings } from "./types"

/** An edit applied to the settings stored when its turn comes. */
type SettingsChange = (stored: PlanningSettings) => PlanningSettings

/**
 * Saves account settings one change at a time, across every component that uses it: each change
 * starts from what the previous save stored, so it sends that save's revision and keeps its values.
 * Resolves with the stored settings.
 */
export function useSettingsWriter(): (
  change: SettingsChange
) => Promise<PlanningSettings> {
  const client = useQueryClient()
  const { mutateAsync } = useMutation({
    scope: { id: "planning-settings" },
    mutationFn: async (change: SettingsChange) =>
      updatePlanningSettings(
        change(
          await client.query({
            ...planningSettingsQueries.current(),
            staleTime: "static",
          })
        )
      ),
    onSuccess: (settings) => {
      client.setQueryData(planningSettingsQueries.current().queryKey, settings)
    },
  })
  return mutateAsync
}
