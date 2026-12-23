import { describe, expect, it } from "vitest"

import type {
  GuildRaidHistory,
  GuildRaidTokens,
} from "@/entities/guild-raid/performance"
import { playerRef } from "@/test/fixtures/guild-raid-pages"

import { piTrend, tokensSummary } from "./right-now-view"

const tokens = (
  finals: boolean[],
  spent: (number | null)[] | null
): GuildRaidTokens => ({
  seasons: finals.map((final, index) => ({
    season: 114 + index,
    final,
    startsAt: null,
    endsAt: null,
    tokenDays: null,
    tokensPerSeason: 28,
  })),
  players: spent
    ? [
        {
          player: playerRef("Me", true),
          cells: spent.map((value) => ({ tokens: value, bombs: null })),
          averageTokens: 25.5,
          averageBombs: null,
        },
      ]
    : [],
  guild: { cells: [], averageTokens: null, averageBombs: null },
})

const history = (pis: (number | null)[]): GuildRaidHistory => ({
  seasons: pis.map((_, index) => ({
    season: 113 + index,
    final: true,
    startsAt: null,
    endsAt: null,
    matched: true,
    median: 1,
    rankedPlayers: null,
  })),
  players: [
    {
      player: playerRef("Me", true),
      cells: pis.map((pi) => ({
        pi,
        hits: pi === null ? null : 5,
        rank: null,
      })),
    },
  ],
})

describe("tokensSummary", () => {
  it("compares the live season with the last one", () => {
    expect(tokensSummary(tokens([true, false], [26, 18]))).toEqual({
      season: 115,
      live: true,
      spent: 18,
      of: 28,
      last: 26,
      average: 25.5,
    })
  })

  it("reads 0 so far in a live season without hits, with or without a row", () => {
    expect(tokensSummary(tokens([true, false], [26, null]))?.spent).toBe(0)
    expect(tokensSummary(tokens([true, false], null))).toMatchObject({
      spent: 0,
      last: null,
      average: null,
    })
  })

  it("calls no other season the last one when the one before isn't stored", () => {
    const response = tokens([true, false], [26, 18])
    response.seasons[0]!.season = 113
    expect(tokensSummary(response)?.last).toBeNull()
  })

  it("shows the last final season when none is live, never a made-up 0", () => {
    expect(tokensSummary(tokens([true, true], [26, 24]))).toMatchObject({
      season: 115,
      live: false,
      spent: 24,
    })
    expect(tokensSummary(tokens([true], [null]))?.spent).toBeNull()
    expect(tokensSummary(tokens([], null))).toBeNull()
  })
})

describe("piTrend", () => {
  it("compares the two newest seasons", () => {
    const trend = piTrend(history([null, 1.06, 1.09]))
    expect(trend?.pi).toBe(1.09)
    expect(trend?.change?.value).toBeCloseTo(0.03)
    expect(trend?.change?.since).toBeNull()
  })

  it("names the earlier season across a gap, a missing newest one included", () => {
    expect(piTrend(history([1.0, null, 1.1]))?.change?.since).toBe(113)
    expect(piTrend(history([1.0, 1.1, null]))).toMatchObject({
      pi: 1.1,
      change: { since: null },
    })
  })

  it("names the earlier season when the one between isn't stored", () => {
    const response = history([1.0, 1.1])
    response.seasons[1]!.season = 115
    expect(piTrend(response)?.change?.since).toBe(113)
  })

  it("has no change with one PI and no trend with none", () => {
    expect(piTrend(history([1.05]))).toEqual({ pi: 1.05, change: null })
    expect(piTrend(history([null]))).toBeNull()
  })
})
