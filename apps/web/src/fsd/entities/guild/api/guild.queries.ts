import { queryOptions } from "@tanstack/react-query"
import type { QueryClient } from "@tanstack/react-query"

import { getGuildPlayers, getMyGuild } from "./guild.api"

export const guildQueries = {
  current: () =>
    queryOptions({
      queryKey: ["guild", "current"] as const,
      queryFn: ({ signal }) => getMyGuild(signal),
    }),
  players: () =>
    queryOptions({
      queryKey: ["guild", "players"] as const,
      queryFn: ({ signal }) => getGuildPlayers(signal),
    }),
}

/** After a claim or name changed: the players and the current guild (its claim fields) are both stale. */
export function invalidateGuildMembers(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({
      queryKey: guildQueries.players().queryKey,
    }),
    queryClient.invalidateQueries({
      queryKey: guildQueries.current().queryKey,
    }),
  ])
}
