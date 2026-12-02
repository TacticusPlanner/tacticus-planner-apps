import { useMemo } from "react"

import { useRaidBossDisplay } from "@/entities/raid-boss"

import type { GuildRaidCatalogResolver } from "./guild-raid-status-view-model"

/** Name/portrait resolution for the Guild Raids status page (see `useRaidBossDisplay`). */
export function useGuildRaidCatalog(): GuildRaidCatalogResolver {
  const display = useRaidBossDisplay()

  return useMemo<GuildRaidCatalogResolver>(
    () => ({
      resolveName: display.name,
      hasName: display.hasName,
      resolvePortrait: display.portrait,
    }),
    [display]
  )
}
