import { hashKey } from "@tanstack/react-query"
import type { QueryClient } from "@tanstack/react-query"

import { guildQueries } from "@/entities/guild"
import { guildRaidPerformanceKeys } from "@/entities/guild-raid/performance"
import { guildRaidSettingsKeys } from "@/entities/guild-raid/setting"
import { forgetGuildRaidStatus } from "@/entities/guild-raid-status"

/**
 * The Guild Raid reads' keys do not name the guild, so when the caller's guild changes (registered, deleted,
 * re-registered by someone else) they are reset here, and the next read is the new guild's. One cache listener
 * covers every path that writes the current guild: a fetch, a register or sync response, a purge's refetch.
 * Returns the unsubscribe.
 */
export function forgetGuildRaidDataOnGuildChange(queryClient: QueryClient) {
  const currentKey = guildQueries.current().queryKey
  let known: { guildId: string | null } | null = null
  return queryClient.getQueryCache().subscribe((event) => {
    if (
      event.type !== "updated" ||
      event.action.type !== "success" ||
      event.query.queryHash !== hashKey(currentKey)
    )
      return
    const current = queryClient.getQueryData(currentKey)
    const guildId =
      current?.state === "registered" ? (current.guild?.guildId ?? null) : null
    if (known && known.guildId !== guildId) {
      for (const queryKey of [
        guildRaidPerformanceKeys.all,
        guildRaidSettingsKeys.all,
      ])
        void queryClient.resetQueries({ queryKey })
      forgetGuildRaidStatus(queryClient)
    }
    known = { guildId }
  })
}
