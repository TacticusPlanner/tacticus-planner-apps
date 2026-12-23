import { afterEach, describe, expect, it, vi } from "vitest"

import type {
  GuildRaidReadiness,
  GuildRaidReadinessRow,
} from "../api/guild-raid-performance.api"
import { advanceReadiness } from "./advance-readiness"

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const AS_OF = "2026-12-22T12:00:00.000Z"
const at = (ms: number) => new Date(Date.parse(AS_OF) + ms).toISOString()

const row = (
  id: string,
  tokens: [number, number | null] | null,
  bomb: [number, number | null] | null = [1, null],
  overrides: Partial<GuildRaidReadinessRow> = {}
): GuildRaidReadinessRow => ({
  player: { playerId: id, label: id, isCaller: false, isFormer: false },
  state: "Shared",
  syncedAt: AS_OF,
  tokens: tokens && {
    current: tokens[0],
    atMost: tokens[0],
    max: 3,
    nextAt: tokens[1] === null ? null : at(tokens[1]),
    regenSeconds: 12 * 3600,
  },
  bomb: bomb && {
    current: bomb[0],
    atMost: bomb[0],
    max: 1,
    nextAt: bomb[1] === null ? null : at(bomb[1]),
    regenSeconds: 18 * 3600,
  },
  burned: null,
  compIds: [],
  ...overrides,
})

const response = (
  players: GuildRaidReadinessRow[],
  totals: Partial<NonNullable<GuildRaidReadiness["totals"]>> | null = {}
): GuildRaidReadiness => ({
  asOf: AS_OF,
  hitsObservedAt: AS_OF,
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
    bombsAssumed: 0,
    bombDamage: null,
    burned: null,
    activeNow: { from: AS_OF, to: at(HOUR), players: 0, bombsReady: 0 },
    ...totals,
  },
  players,
})

afterEach(() => vi.useRealTimers())

describe("advanceReadiness", () => {
  it("adds a token when it is due, caps the player and counts both in the totals", () => {
    const read = response([row("a", [2, MINUTE])])

    expect(advanceReadiness(read, MINUTE - 1).rows[0]?.tokens?.current).toBe(2)

    const after = advanceReadiness(read, MINUTE)
    expect(after.rows[0]?.tokens).toMatchObject({ current: 3, nextAt: null })
    expect(after.rows[0]?.tokens?.atMost).toBe(3)
    expect(after.totals).toMatchObject({
      tokensHeld: 42,
      tokensHeldAtMost: 44,
      cappedPlayers: 4,
    })
    // The response itself stays as it arrived.
    expect(read.totals?.tokensHeld).toBe(41)
  })

  it("adds several at once and starts the next countdown from the last arrival", () => {
    const after = advanceReadiness(response([row("a", [0, HOUR])]), 14 * HOUR)
    expect(after.rows[0]?.tokens).toMatchObject({
      current: 2,
      nextAt: at(25 * HOUR),
    })
    expect(after.totals).toMatchObject({ tokensHeld: 43, cappedPlayers: 3 })
  })

  it("never goes past the maximum, however long it waits", () => {
    const after = advanceReadiness(response([row("a", [0, HOUR])]), 500 * HOUR)
    expect(after.rows[0]?.tokens).toMatchObject({ current: 3, nextAt: null })
    expect(after.totals?.tokensHeld).toBe(44)
  })

  it("leaves a full bucket alone", () => {
    const after = advanceReadiness(response([row("a", [3, null])]), 90 * HOUR)
    expect(after.rows[0]?.tokens).toMatchObject({ current: 3, nextAt: null })
    expect(after.totals).toMatchObject({ tokensHeld: 41, cappedPlayers: 3 })
  })

  it("counts a bomb that became ready", () => {
    const after = advanceReadiness(
      response([row("a", [3, null], [0, HOUR])]),
      HOUR
    )
    expect(after.rows[0]?.bomb).toMatchObject({ current: 1, nextAt: null })
    expect(after.totals?.bombsReady).toBe(10)
  })

  it("leaves a count that is only known to a range to the next read", () => {
    const range = row("a", [1, null])
    if (range.tokens) range.tokens.atMost = 2
    const after = advanceReadiness(response([range]), 90 * HOUR)
    expect(after.rows[0]?.tokens).toMatchObject({ current: 1, atMost: 2 })
    expect(after.totals).toMatchObject({ tokensHeld: 41, tokensHeldAtMost: 43 })
  })

  it("changes the totals below Whole guild by the caller's own row only", () => {
    const own = row("me", [1, MINUTE], [1, null], {
      player: { playerId: "me", label: "Me", isCaller: true, isFormer: false },
    })
    expect(advanceReadiness(response([own]), MINUTE).totals).toMatchObject({
      members: 24,
      tokensHeld: 42,
      cappedPlayers: 3,
    })
  })

  it("ticks an opted-out caller's own row without counting it", () => {
    const own = row("me", [2, MINUTE], [0, MINUTE], { state: "NotShared" })
    const after = advanceReadiness(response([own]), MINUTE)
    expect(after.rows[0]?.tokens?.current).toBe(3)
    expect(after.totals).toMatchObject({
      tokensHeld: 41,
      cappedPlayers: 3,
      bombsReady: 9,
    })
  })

  it("passes rows without figures and withheld totals through", () => {
    const after = advanceReadiness(
      response([row("a", null, null, { state: "NoData" })], null),
      HOUR
    )
    expect(after.totals).toBeNull()
    expect(after.rows[0]).toMatchObject({ tokens: null, bomb: null })
  })

  it("does not read the device's clock, so a wrong one shifts nothing", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2031-01-01T00:00:00Z"))
    const after = advanceReadiness(response([row("a", [2, HOUR])]), MINUTE)
    expect(after.nowMs).toBe(Date.parse(AS_OF) + MINUTE)
    expect(after.rows[0]?.tokens?.current).toBe(2)
  })
})
