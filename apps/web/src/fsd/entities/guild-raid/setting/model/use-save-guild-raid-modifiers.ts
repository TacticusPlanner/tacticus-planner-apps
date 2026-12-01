import { useMutation, useQueryClient } from "@tanstack/react-query"

import { setGuildRaidModifiers } from "../api/guild-raid-settings.api"
import type {
  GuildRaidModifierChange,
  GuildRaidModifiers,
} from "../api/guild-raid-settings.api"
import { guildRaidSettingsKeys } from "../api/guild-raid-settings.queries"

/**
 * Saves the listed encounters' modifiers of one season; the API merges them, so two leaders editing
 * different encounters never overwrite each other. The stored season replaces every cached read of it
 * (by number and as "latest").
 */
export function useSaveGuildRaidModifiers() {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    scope: { id: "guild-raid-modifiers" },
    mutationFn: ({
      season,
      changes,
    }: {
      season: number
      changes: readonly GuildRaidModifierChange[]
    }) => setGuildRaidModifiers(season, changes),
    onSuccess: (result) => {
      queryClient.setQueriesData<GuildRaidModifiers>(
        {
          queryKey: [...guildRaidSettingsKeys.all, "modifiers"],
          predicate: (query) =>
            (query.state.data as GuildRaidModifiers | undefined)?.season ===
            result.season,
        },
        result
      )
    },
  })
  return {
    save: (season: number, changes: readonly GuildRaidModifierChange[]) =>
      mutation.mutateAsync({ season, changes }),
    saving: mutation.isPending,
  }
}
