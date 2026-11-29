import type {
  GuildRaidAccess,
  GuildRaidPlayerRef,
} from "../api/guild-raid-performance.api"

/** The five levels the page shows (spec: guild-performance-shell, "Access levels map to flags and copy"). */
type RaidAccessLevel =
  "wholeGuild" | "ownAndTotals" | "totalsUnconfirmed" | "ownOnly" | "none"

export type RaidAccessFlags = {
  level: RaidAccessLevel
  /** Other players' names and teams. */
  seesOthers: boolean
  /** Guild totals: counts, maxima, best hits, loops. */
  seesTotals: boolean
  /** Guild averages to compare with. */
  seesAverages: boolean
  /** The caller's own hits. */
  seesOwnHits: boolean
  isUnconfirmed: boolean
  noAccess: boolean
}

const levels: Record<GuildRaidAccess, RaidAccessLevel> = {
  WholeGuild: "wholeGuild",
  OwnAndAggregates: "ownAndTotals",
  GuildAggregates: "totalsUnconfirmed",
  Own: "ownOnly",
  None: "none",
}

/** Every tab branches on these flags, never on the level's name. */
export function raidAccessFlags(access: GuildRaidAccess): RaidAccessFlags {
  const level = levels[access]
  return {
    level,
    seesOthers: level === "wholeGuild",
    seesTotals:
      level === "wholeGuild" ||
      level === "ownAndTotals" ||
      level === "totalsUnconfirmed",
    seesAverages: level !== "none",
    seesOwnHits:
      level === "wholeGuild" || level === "ownAndTotals" || level === "ownOnly",
    isUnconfirmed: level === "totalsUnconfirmed",
    noAccess: level === "none",
  }
}

export type PlayerLabel =
  | { kind: "named"; label: string; isCaller: boolean; isFormer: boolean }
  | { kind: "guildmate" }

/**
 * How a player is shown: their label below Whole guild only when it is the caller, else "Guildmate".
 * A null player (another member's hit the API left unnamed) is a guildmate too.
 */
export function displayName(
  player: GuildRaidPlayerRef | null | undefined,
  flags: RaidAccessFlags
): PlayerLabel {
  if (!player || (!flags.seesOthers && !player.isCaller)) {
    return { kind: "guildmate" }
  }
  return {
    kind: "named",
    label: player.label ?? "",
    isCaller: player.isCaller,
    isFormer: player.isFormer,
  }
}
