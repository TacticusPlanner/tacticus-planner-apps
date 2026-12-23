import type { GuildRaidKeyIssue } from "@/entities/guild-raid-status"
import { resourceCountdown } from "@/features/guild-raid/status"
import type {
  GuildRaidCountdown,
  GuildRaidStatusView,
} from "@/features/guild-raid/status"

import type { LiveRaidSeason } from "./damage/raid-targets"

export type GuildRaidResourceView = {
  current: number
  max: number
  countdown: GuildRaidCountdown
}

export type GuildRaidResourcesView =
  | { kind: "unavailable" }
  | {
      kind: "available"
      observedAtMs: number
      tokens: GuildRaidResourceView
      bombs: GuildRaidResourceView
    }

export type GuildRaidsViewModel = {
  status: GuildRaidStatusView
  /** The live season as the API sent it (stats, steps and active modifiers), for the damage
   *  estimates; null without an active season. */
  liveSeason: LiveRaidSeason | null
  resources: GuildRaidResourcesView
  refresh: () => void
  isRefreshing: boolean
  hasRefreshError: boolean
  keyIssue: GuildRaidKeyIssue | null
}

export type GuildRaidTokenBucket = {
  current: number
  max: number
  nextTokenInSeconds: number
}

export function buildGuildRaidResourcesView(params: {
  guildRaidTokens: {
    tokens: GuildRaidTokenBucket
    bombTokens: GuildRaidTokenBucket
  } | null
  observedAtMs: number | undefined
  nowMs: number
}): GuildRaidResourcesView {
  const { guildRaidTokens, observedAtMs, nowMs } = params

  if (!guildRaidTokens || observedAtMs === undefined) {
    return { kind: "unavailable" }
  }

  return {
    kind: "available",
    observedAtMs,
    tokens: {
      current: guildRaidTokens.tokens.current,
      max: guildRaidTokens.tokens.max,
      countdown: resourceCountdown(guildRaidTokens.tokens, observedAtMs, nowMs),
    },
    bombs: {
      current: guildRaidTokens.bombTokens.current,
      max: guildRaidTokens.bombTokens.max,
      countdown: resourceCountdown(
        guildRaidTokens.bombTokens,
        observedAtMs,
        nowMs
      ),
    },
  }
}
