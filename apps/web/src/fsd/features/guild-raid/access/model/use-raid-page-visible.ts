import { useQuery } from "@tanstack/react-query"

import { guildQueries } from "@/entities/guild"
import {
  guildRaidSettingsQueries,
  hiddenPagesFor,
} from "@/entities/guild-raid/setting"
import type { GuildRaidPage } from "@/entities/guild-raid/setting"

/** Whether the caller's role sees a Guild Raid page, for a link to it. True until the settings say otherwise. */
export function useRaidPageVisible() {
  const guild = useQuery(guildQueries.current()).data
  const settings = useQuery(guildRaidSettingsQueries.settings()).data
  const hidden =
    guild?.state === "registered" && guild.guild && settings
      ? hiddenPagesFor(settings.hiddenPages, guild.guild.callerRole)
      : []
  return (page: GuildRaidPage) => !hidden.includes(page)
}
