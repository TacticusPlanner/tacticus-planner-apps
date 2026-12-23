import type { QueryClient } from "@tanstack/react-query"

/** Marks every forced refresh, so components that check on their own don't ask twice. */
export const guildRaidStatusRefreshKey = [
  "guild-raid-status",
  "refresh",
] as const

// The API's own cooldown between two reads of the game.
const COOLDOWN_MS = 60_000

/** Whether a refresh was asked for within the API's cooldown, whatever came of it: another would change nothing. */
export const refreshedRecently = (client: QueryClient) =>
  client
    .getMutationCache()
    .findAll({ mutationKey: guildRaidStatusRefreshKey })
    .some((mutation) => Date.now() - mutation.state.submittedAt < COOLDOWN_MS)

/** Forgets the refreshes asked for so far: the cooldown is per guild, so a former guild's says nothing about the next. */
export function forgetRefreshes(client: QueryClient) {
  const cache = client.getMutationCache()
  for (const mutation of cache.findAll({
    mutationKey: guildRaidStatusRefreshKey,
  }))
    cache.remove(mutation)
}
