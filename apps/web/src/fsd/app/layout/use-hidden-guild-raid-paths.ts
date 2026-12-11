import { useQuery } from "@tanstack/react-query"

import { guildQueries } from "@/entities/guild"
import {
  guildRaidSettingsQueries,
  hiddenPagesFor,
  isBuiltPage,
  pagePath,
} from "@/entities/guild-raid/setting"

/**
 * The Guild Raid page paths the caller's guild hides from their role, from the cached guild and Guild
 * Raid settings only: the nav never fetches them itself, so until a guild page has read them every
 * page shows, and the Guild Raid layout sends a hidden page to the role's first visible one.
 */
export function useHiddenGuildRaidPaths(): readonly string[] {
  const guild = useQuery({ ...guildQueries.current(), enabled: false }).data
  const settings = useQuery({
    ...guildRaidSettingsQueries.settings(),
    enabled: false,
  }).data
  const registered = guild?.state === "registered" ? guild.guild : null
  if (!registered || !settings) return []
  return hiddenPagesFor(settings.hiddenPages, registered.callerRole)
    .filter(isBuiltPage)
    .map((page) => `/guild/raid/${pagePath(page)}`)
}
