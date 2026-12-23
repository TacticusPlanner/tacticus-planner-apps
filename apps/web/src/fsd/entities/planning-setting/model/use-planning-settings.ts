import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useIsAuthenticated } from "@azure/msal-react"

import { planningSettingsQueries } from "../api/planning-settings.queries"
import { updatePlanningSettings } from "../api/planning-settings.api"
import { defaultPlanningSettings } from "./types"
import type { PlanningSettings } from "./types"

export function usePlanningSettings() {
  const isAuthenticated = useIsAuthenticated()
  const client = useQueryClient()
  const query = useQuery({
    ...planningSettingsQueries.current(),
    enabled: isAuthenticated,
  })
  const mutation = useMutation({
    mutationFn: updatePlanningSettings,
    onSuccess: (settings) => {
      client.setQueryData(planningSettingsQueries.current().queryKey, settings)
    },
  })

  return {
    settings: query.data ?? defaultPlanningSettings,
    loading: isAuthenticated && query.isPending,
    /** The read failed: `settings` are the defaults, not the account's. */
    failed: isAuthenticated && query.isError && query.data === undefined,
    retry: () => void query.refetch(),
    /** Reads the stored settings again, for a save to start from after another device's change (a 409). */
    reload: (): Promise<PlanningSettings> =>
      client.query({ ...planningSettingsQueries.current(), staleTime: 0 }),
    /** Resolves with the stored settings, whose `revision` the next save must send. */
    save: (settings: PlanningSettings): Promise<PlanningSettings> =>
      mutation.mutateAsync(settings),
  }
}
