import type {
  GuildRaidHistory,
  GuildRaidTokens,
} from "@/entities/guild-raid/performance"

export type TokensSummary = {
  season: number
  live: boolean
  /** Null for a final season the caller has no figure in. */
  spent: number | null
  of: number
  /** The season just before; null when it isn't stored, or without a figure in it. */
  last: number | null
  average: number | null
}

/** The caller's tokens in the newest season and the one before (Right now's second card). Null without a season. */
export function tokensSummary(response: GuildRaidTokens): TokensSummary | null {
  const index = response.seasons.length - 1
  const newest = response.seasons[index]
  if (!newest) return null
  const own = response.players.find((row) => row.player.isCaller)
  const live = !newest.final
  return {
    season: newest.season,
    live,
    spent: own?.cells[index]?.tokens ?? (live ? 0 : null),
    of: newest.tokensPerSeason,
    last:
      response.seasons[index - 1]?.season === newest.season - 1
        ? (own?.cells[index - 1]?.tokens ?? null)
        : null,
    average: own?.averageTokens ?? null,
  }
}

export type PiTrend = {
  pi: number
  change: {
    value: number
    /** The earlier season, when it is not the one just before. */
    since: number | null
  } | null
}

/** The caller's newest PI against the one before it (Right now's third card). Null without any PI. */
export function piTrend(response: GuildRaidHistory): PiTrend | null {
  const own = response.players.find((row) => row.player.isCaller)
  const [newest, before] = response.seasons
    .flatMap(({ season }, index) => {
      const pi = own?.cells[index]?.pi
      return pi == null ? [] : [{ season, pi }]
    })
    .toReversed()
  if (!newest) return null
  return {
    pi: newest.pi,
    change: before
      ? {
          value: newest.pi - before.pi,
          since: before.season === newest.season - 1 ? null : before.season,
        }
      : null,
  }
}
