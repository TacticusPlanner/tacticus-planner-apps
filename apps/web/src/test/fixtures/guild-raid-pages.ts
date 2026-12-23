import type { ApiSchemas } from "@/shared/api"

type GuildRaidAccess = ApiSchemas["GuildRaidAccess"]
type GuildRaidReadiness = ApiSchemas["GuildRaidReadinessResponse"]
type GuildRaidReadinessRow = ApiSchemas["GuildRaidReadinessRow"]

/** `GET guild` for a registered guild whose caller has `access`. */
export function guildResponse(access: GuildRaidAccess, role = "Member") {
  const leader = role === "Leader"
  return {
    state: "registered",
    guild: {
      guildId: "g-1",
      tacticusGuildId: "t-1",
      tag: "GRIM",
      name: "Iron Wake",
      level: 40,
      lastSyncSucceededAt: null,
      callerRole: role,
      canSynchronize: leader,
      callerClaimState: "verified",
      canManageMembers: leader,
      pendingClaimCount: 0,
      confirmedLeaderMemberIds: [],
      members: [],
      raidAccess: { officer: "WholeGuild", member: "OwnAndAggregates" },
      callerRaidAccess: access,
    },
  }
}

/** `GET guild/raid/settings` with the given pages hidden from Members. */
export function raidSettingsResponse(hiddenFromMembers: string[] = []) {
  return {
    firstPage: { leaders: "overview", members: "yourOverview" },
    hiddenPages: { officers: [], members: hiddenFromMembers },
    privacy: { teamMinimumPlayers: 3, showNames: false },
    defaultFilter: {
      bosses: null,
      encounters: "Boss",
      damage: "Battle",
      kills: "Exclude",
    },
    tokens: {
      mode: "Fixed",
      perSeason: 28,
      perDay: 2,
      fullSpendAt: 26,
      warnBelow: 23,
      allowPersonalBands: true,
    },
    revision: 0,
    updatedAt: null,
    updatedBy: null,
  }
}

export const playerRef = (label: string, isCaller = false) => ({
  playerId: `id-${label}`,
  label,
  isCaller,
  isFormer: false,
})

/** The time every readiness fixture is as of. */
export const READY_AS_OF = "2026-12-22T12:00:00.000Z"
const at = (minutes: number) =>
  new Date(Date.parse(READY_AS_OF) + minutes * 60_000).toISOString()

/** A readiness row holding `tokens` of 3 with the next in `nextMinutes`; null tokens for a row without figures. */
export function readinessRowOf(
  label: string,
  tokens: number | null,
  overrides: Partial<GuildRaidReadinessRow> = {},
  nextMinutes = 252
): GuildRaidReadinessRow {
  const bombReady = tokens !== null && tokens > 1
  return {
    player: playerRef(label),
    state: "Shared",
    syncedAt: tokens === null ? null : at(-180),
    tokens:
      tokens === null
        ? null
        : {
            current: tokens,
            atMost: tokens,
            max: 3,
            nextAt: tokens === 3 ? null : at(nextMinutes),
            regenSeconds: 43_200,
          },
    bomb:
      tokens === null
        ? null
        : {
            current: bombReady ? 1 : 0,
            atMost: bombReady ? 1 : 0,
            max: 1,
            nextAt: bombReady ? null : at(600),
            regenSeconds: 64_800,
          },
    burned: tokens === null ? null : { least: 0, most: 0 },
    compIds: [],
    ...overrides,
  }
}

/** `GET guild/raid/readiness` with the spec's worked example as its totals. */
export function readinessResponse(
  players: GuildRaidReadinessRow[],
  totals: Partial<NonNullable<GuildRaidReadiness["totals"]>> | null = {}
): GuildRaidReadiness {
  return {
    asOf: READY_AS_OF,
    hitsObservedAt: at(-10),
    totals: totals && {
      members: 24,
      sharedPlayers: 21,
      notSharedPlayers: 1,
      noDataPlayers: 2,
      tokensHeld: 41,
      tokensHeldAtMost: 43,
      tokenSlots: 72,
      tokenSlotsShared: 63,
      tokenSlotsNotShared: 3,
      tokenSlotsNoData: 6,
      bombPlayers: 23,
      bombsReady: 9,
      cappedPlayers: 3,
      bombsAssumed: 2,
      burned: { season: 116, least: 27.04, most: 27.46 },
      bombDamage: { lowest: 14_000, highest: 18_000 },
      activeNow: {
        from: "2026-12-22T12:00:00.000Z",
        to: "2026-12-22T13:00:00.000Z",
        players: 10,
        bombsReady: 4,
      },
      ...totals,
    },
    players,
  }
}
