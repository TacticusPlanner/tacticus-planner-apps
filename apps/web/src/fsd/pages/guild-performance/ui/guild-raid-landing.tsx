import { Navigate, useLocation } from "react-router"
import { useQuery } from "@tanstack/react-query"

import { guildQueries } from "@/entities/guild"
import {
  firstPageFor,
  guildRaidSettingsQueries,
  pagePath,
} from "@/entities/guild-raid/setting"
import { PageContainer } from "@/widgets/page-container"

import { PerformanceSkeleton } from "./performance-states"

/**
 * `/guild/raid`: opens the first page the guild set for the caller's role group, keeping the query.
 * A page the app has not built yet or the guild hides from the role opens the role's first visible
 * page; settings that fail to load open Damage; a role that sees no page goes to Members.
 */
export function GuildRaidLanding() {
  const location = useLocation()
  const guildQuery = useQuery(guildQueries.current())
  const guild =
    guildQuery.data?.state === "registered" ? guildQuery.data.guild : null
  const settingsQuery = useQuery({
    ...guildRaidSettingsQueries.settings(),
    enabled: guild !== null,
    // The layout read them already: a failed read opens Damage instead of reading again, which would
    // put the layout back into its skeleton and unmount this redirect.
    retryOnMount: false,
  })

  if (guildQuery.isPending || (guild !== null && settingsQuery.isPending)) {
    return (
      <PageContainer>
        <PerformanceSkeleton />
      </PageContainer>
    )
  }

  const page =
    guild && settingsQuery.data
      ? firstPageFor(settingsQuery.data, guild.callerRole)
      : "damage"
  if (page === null) return <Navigate replace to="/guild/members" />
  return (
    <Navigate
      replace
      to={{
        pathname: `/guild/raid/${pagePath(page)}`,
        search: location.search,
      }}
    />
  )
}
