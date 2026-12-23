import type { QueryClient } from "@tanstack/react-query"

import type {
  GuildRaidStatusResponse,
  GuildRaidStatusResult,
} from "../api/guild-raid-status.api"
import { guildRaidStatusQueryKey } from "../api/guild-raid-status.queries"
import { forgetRefreshes } from "./refreshed-recently"

/** How often each client's guild has changed. The status key doesn't name the guild, so a refresh compares this. */
const guildChanges = new WeakMap<QueryClient, number>()

/** Which guild a refresh starts for; `storeRefreshedStatus` takes it back. */
export const raidStatusGuild = (client: QueryClient) =>
  guildChanges.get(client) ?? 0

/**
 * Stores what a refresh returned, over a read that is still running. Nothing is stored when the caller's guild changed
 * since the refresh started: the status is the former guild's.
 */
export async function storeRefreshedStatus(
  client: QueryClient,
  status: GuildRaidStatusResponse,
  startedFor: number
): Promise<void> {
  if (startedFor !== raidStatusGuild(client)) return
  await client.cancelQueries({ queryKey: guildRaidStatusQueryKey })
  if (startedFor !== raidStatusGuild(client)) return
  const observed: GuildRaidStatusResult = { kind: "observed", status }
  client.setQueryData(guildRaidStatusQueryKey, observed)
}

/** Drops the status when another guild becomes the caller's, and whatever a running refresh brings for the old one. */
export function forgetGuildRaidStatus(client: QueryClient) {
  guildChanges.set(client, raidStatusGuild(client) + 1)
  forgetRefreshes(client)
  void client.resetQueries({ queryKey: guildRaidStatusQueryKey })
}
