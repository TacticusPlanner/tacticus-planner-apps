import { useEffect, useRef, useState } from "react"

import { useLoadGuildRaidHistory } from "@/entities/guild-raid/performance"
import type { GuildRaidSummary } from "@/entities/guild-raid/performance"

/** Tokens shows up to this many seasons; the API loads older ones until the guild stores this many. */
const TOKENS_SEASONS = 12

/** The seasons the load is expected to store, oldest first: the newest not-loaded ones, as many as are missing. */
function olderSeasonsPlan(seasons: GuildRaidSummary["seasons"]): number[] {
  const stored = seasons.filter((s) => s.detail !== "NotLoaded").length
  return seasons
    .filter((s) => s.detail === "NotLoaded")
    .map((s) => s.season)
    .toSorted((a, b) => b - a)
    .slice(0, Math.max(0, TOKENS_SEASONS - stored))
    .toReversed()
}

/**
 * Tokens loads older seasons (spec: guild-performance-tokens, "Tokens loads older seasons"): one request when the
 * page opens, in which the API loads the missing seasons newest first. The tokens are read again when it answers.
 * `pending` lists the seasons expected, oldest first, for placeholder columns while it runs. `failed` is set when
 * the request fails or reports a season it could not read; `retry` sends it again.
 */
export function useLoadOlderSeasons({
  seasons,
  enabled,
}: {
  seasons: GuildRaidSummary["seasons"] | undefined
  enabled: boolean
}) {
  const load = useLoadGuildRaidHistory()
  // Planned once, from the seasons listed when Tokens opens.
  const [planned] = useState(() =>
    enabled && seasons ? olderSeasonsPlan(seasons) : []
  )
  const started = useRef(false)
  const { mutate } = load
  useEffect(() => {
    if (started.current || planned.length === 0) return
    started.current = true
    mutate()
  }, [mutate, planned])

  const running = load.isPending || (load.isIdle && planned.length > 0)
  return {
    pending: running ? planned : [],
    failed: load.isError || typeof load.data?.failedAt === "number",
    retry: () => {
      mutate()
    },
  }
}
