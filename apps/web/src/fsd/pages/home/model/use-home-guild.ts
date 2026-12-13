import { useQuery } from "@tanstack/react-query"

import { guildQueries } from "@/entities/guild"
import { usePlayerChunk } from "@/shared/local-data"

import type { HomeEventRow } from "./select-home-events"
import type { HomeEventsState } from "./use-home-events"

type GuildWarRow = Extract<HomeEventRow, { type: "guildWar" }>

export interface HomeGuildCard {
  /** The synced raid and bomb tokens; `null` without guild raid data. */
  raid: {
    tokens: { current: number; max: number }
    bombs: { current: number; max: number }
  } | null
  /** The running Guild War phase, else the next one; `null` when the calendar has neither. */
  war: GuildWarRow | null
  nowMs: number
}

/**
 * The phone Home's Guild card: only for a player whose guild is registered, and only the rows
 * that have data (the guild raid tokens from the last sync, the Guild War phase from the
 * calendar). `null` hides the card.
 */
export function useHomeGuildCard(
  events: HomeEventsState
): HomeGuildCard | null {
  const guild = useQuery(guildQueries.current())
  const raid = usePlayerChunk(
    "live-progress",
    (chunk) => chunk?.gameModeTokens.guildRaid ?? null
  )
  if (guild.data?.state !== "registered" || !guild.data.guild) return null

  const raidTokens =
    raid.status === "ready" && raid.data
      ? { tokens: raid.data.tokens, bombs: raid.data.bombTokens }
      : null
  const war =
    events.status === "ready"
      ? ([...events.live, ...events.upcoming].find(
          (row): row is GuildWarRow => row.type === "guildWar"
        ) ?? null)
      : null
  if (!raidTokens && !war) return null
  return {
    raid: raidTokens,
    war,
    // Only the war row counts down, and it exists only once the events are ready.
    nowMs: events.status === "ready" ? events.nowMs : 0,
  }
}
