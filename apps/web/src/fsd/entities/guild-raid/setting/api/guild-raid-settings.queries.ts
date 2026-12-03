import { queryOptions } from "@tanstack/react-query"

import { SERVER_DATA_STALE_TIME } from "@/shared/api"

import { getGuildRaidSettings } from "./guild-raid-settings.api"

export const guildRaidSettingsKeys = {
  all: ["guild-raid-settings"] as const,
  settings: () => [...guildRaidSettingsKeys.all, "settings"] as const,
}

export const guildRaidSettingsQueries = {
  /** The guild's effective settings (the defaults while none are stored), for any linked member. */
  settings: () =>
    queryOptions({
      queryKey: guildRaidSettingsKeys.settings(),
      queryFn: ({ signal }) => getGuildRaidSettings(signal),
      staleTime: SERVER_DATA_STALE_TIME,
    }),
}
