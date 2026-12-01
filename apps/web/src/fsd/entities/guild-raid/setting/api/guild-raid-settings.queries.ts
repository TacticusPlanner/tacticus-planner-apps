import { queryOptions } from "@tanstack/react-query"

import { SERVER_DATA_STALE_TIME } from "@/shared/api"

import {
  getGuildRaidModifiers,
  getGuildRaidSettings,
} from "./guild-raid-settings.api"
import type { GuildRaidModifierSeason } from "./guild-raid-settings.api"

export const guildRaidSettingsKeys = {
  all: ["guild-raid-settings"] as const,
  settings: () => [...guildRaidSettingsKeys.all, "settings"] as const,
  modifiers: (season: GuildRaidModifierSeason) =>
    [...guildRaidSettingsKeys.all, "modifiers", season] as const,
}

export const guildRaidSettingsQueries = {
  /** The guild's effective settings (the defaults while none are stored), for any linked member. */
  settings: () =>
    queryOptions({
      queryKey: guildRaidSettingsKeys.settings(),
      queryFn: ({ signal }) => getGuildRaidSettings(signal),
      staleTime: SERVER_DATA_STALE_TIME,
    }),
  /** A stored season's Legendary and Mythic encounters with their texts. */
  modifiers: (season: GuildRaidModifierSeason) =>
    queryOptions({
      queryKey: guildRaidSettingsKeys.modifiers(season),
      queryFn: ({ signal }) => getGuildRaidModifiers(season, signal),
      staleTime: SERVER_DATA_STALE_TIME,
    }),
}
