import { describe, expect, it } from "vitest"

import type { GuildRaidHistory } from "@/entities/guild-raid/performance"
import { playerRef } from "@/test/fixtures/guild-raid-pages"

import {
  endLabels,
  historyView,
  labelledSeasons,
  piY,
  seasonDetails,
  segments,
  unmatchedRuns,
} from "./history-view"

const WHOLE = { seesOthers: true, seesOwnHits: true }
const MEMBER = { seesOthers: false, seesOwnHits: true }
const UNCONFIRMED = { seesOthers: false, seesOwnHits: false }

const season = (
  number: number,
  median: number | null,
  overrides: Partial<GuildRaidHistory["seasons"][number]> = {}
) => ({
  season: number,
  final: true,
  startsAt: null,
  endsAt: null,
  matched: true,
  median,
  rankedPlayers: 24,
  ...overrides,
})
const row = (
  player: ReturnType<typeof playerRef>,
  pis: (number | null)[]
): GuildRaidHistory["players"][number] => ({
  player,
  cells: pis.map((pi) => ({
    pi,
    hits: pi === null ? null : 10,
    rank: pi === null ? null : 2,
  })),
})

const worked: GuildRaidHistory = {
  seasons: [season(114, 0.96), season(115, 1, { final: false })],
  players: [
    row(playerRef("A", true), [1.17, 1.21]),
    row(playerRef("B"), [0.9, 1.3]),
    row(playerRef("C"), [1.4, 1.1]),
    row(playerRef("D"), [0.8, 0.7]),
    row({ ...playerRef("Gone"), isFormer: true }, [2.5, null]),
  ],
}
const styles = (view: ReturnType<typeof historyView>) =>
  Object.fromEntries(
    view.lines.map((line) => [line.label || line.key, line.style])
  )

describe("historyView", () => {
  it("highlights the picked player against the median, the others grey (worked example)", () => {
    const view = historyView(worked, "id-A", WHOLE)
    expect(styles(view)).toEqual({
      A: "primary",
      median: "median",
      B: "other",
      C: "other",
      D: "other",
    })
    expect(view.lines.at(-1)?.values).toEqual([1.17, 1.21])
    expect(view.player?.label).toBe("A")
  })

  it("highlights the newest season's top three without a pick, and offers no former player", () => {
    const view = historyView(worked, null, WHOLE)
    expect(styles(view)).toEqual({
      B: 0,
      A: 1,
      C: 2,
      median: "median",
      D: "other",
    })
    expect(view.options.map((option) => option.label)).toEqual([
      "A",
      "B",
      "C",
      "D",
    ])
    // A former player's 2.5 is not drawn, so it doesn't stretch the axis either.
    expect(view.max).toBe(1.6)
  })

  it("takes the top three from the newest season that has figures", () => {
    const view = historyView(
      {
        seasons: [
          season(114, 1),
          season(115, null, { matched: false, final: false }),
        ],
        players: [
          row(playerRef("A"), [1, null]),
          row(playerRef("B"), [1.2, null]),
        ],
      },
      null,
      WHOLE
    )
    expect(styles(view)).toMatchObject({ B: 0, A: 1 })
  })

  it("draws a Member's own line and the median, and the median alone while unconfirmed", () => {
    const own = { ...worked, players: worked.players.slice(0, 1) }
    expect(styles(historyView(own, null, MEMBER))).toEqual({
      A: "primary",
      median: "median",
    })
    const unconfirmed = historyView(
      { ...worked, players: [] },
      null,
      UNCONFIRMED
    )
    expect(styles(unconfirmed)).toEqual({ median: "median" })
    expect(unconfirmed.player).toBeNull()
  })

  it("covers 0.5 to 1.6, and widens for a value outside", () => {
    expect(historyView(worked, null, WHOLE)).toMatchObject({
      min: 0.5,
      max: 1.6,
    })
    const wide = historyView(
      { ...worked, players: [row(playerRef("A"), [0.32, 2.04])] },
      null,
      WHOLE
    )
    expect(wide.min).toBeCloseTo(0.3)
    expect(wide.max).toBeCloseTo(2.1)
    expect(wide.ticks.every((tick) => tick >= 0.3 && tick <= 2.1)).toBe(true)
    expect(wide.ticks.length).toBeGreaterThan(2)
  })
})

describe("the table", () => {
  const gaps: GuildRaidHistory = {
    seasons: [season(112, 1), season(113, 1), season(114, 1)],
    players: [row(playerRef("A", true), [1.1, null, 1.17])],
  }

  it("lists the newest first, the change reaching over a missed season", () => {
    const { table } = historyView(gaps, null, MEMBER)
    expect(table.map((item) => item.season)).toEqual([114, 113, 112])
    expect(table[0]?.change).toBeCloseTo(0.07)
    expect(table[1]).toMatchObject({ pi: null, change: null, hits: null })
    expect(table[2]).toMatchObject({ pi: 1.1, change: null })
  })

  it("shows the median and its change without a player", () => {
    const { table } = historyView(worked, null, WHOLE)
    expect(table[0]).toMatchObject({ season: 115, live: true, pi: 1 })
    expect(table[0]?.change).toBeCloseTo(0.04)
  })
})

describe("the drawing", () => {
  it("breaks a line at a missed season and keeps a lone point", () => {
    expect(segments([1, 1.1, null, 1.2, null])).toEqual([
      [
        { index: 0, pi: 1 },
        { index: 1, pi: 1.1 },
      ],
      [{ index: 3, pi: 1.2 }],
    ])
    // One stored season: a single point.
    expect(segments([1])).toEqual([[{ index: 0, pi: 1 }]])
  })

  it("labels neighbouring seasons without matching hits once", () => {
    const seasons = [false, false, true, false].map((matched) => ({ matched }))
    expect(unmatchedRuns(seasons)).toEqual([
      { from: 0, to: 1 },
      { from: 3, to: 3 },
    ])
  })

  it("leaves out every other season label from the newest back", () => {
    expect(labelledSeasons(4, 1)).toEqual([0, 1, 2, 3])
    expect(labelledSeasons(4, 2)).toEqual([1, 3])
    expect(labelledSeasons(5, 2)).toEqual([0, 2, 4])
  })

  it("keeps the names at the lines' ends apart and inside the plot", () => {
    const view = historyView(
      {
        seasons: [season(115, 1)],
        players: [
          row(playerRef("A"), [0.5]),
          row(playerRef("B"), [0.51]),
          row(playerRef("C"), [0.52]),
        ],
      },
      null,
      WHOLE
    )
    const names = endLabels(view, 0.1)
    expect(names.map((name) => name.label)).toEqual(["C", "B", "A"])
    expect(names.map((name) => name.y)).toEqual([
      expect.closeTo(0.8),
      expect.closeTo(0.9),
      expect.closeTo(1),
    ])
    expect(piY(1.6, view)).toBe(0)
  })
})

describe("seasonDetails", () => {
  it("gives the highlighted player's figures, the median and the rank", () => {
    const view = historyView(worked, "id-A", WHOLE)
    expect(seasonDetails(view, worked, 0)).toMatchObject({
      season: 114,
      players: [{ label: "A", pi: 1.17, rank: 2 }],
      median: 0.96,
      ranked: 24,
    })
  })

  it("leaves out a rank still cached from before the caller's level was lowered", () => {
    const view = historyView(worked, null, MEMBER)
    expect(seasonDetails(view, worked, 0)?.players).toMatchObject([
      { label: "A", pi: 1.17, rank: null },
    ])
  })

  it("tells a season without matching hits from one the player missed", () => {
    const response: GuildRaidHistory = {
      seasons: [
        season(113, null, { matched: false, rankedPlayers: null }),
        season(114, 1),
        season(115, 1),
      ],
      players: [row(playerRef("A", true), [null, null, 1.1])],
    }
    const view = historyView(response, null, MEMBER)
    expect(view.seasons).toHaveLength(3)
    expect(seasonDetails(view, response, 0)?.matched).toBe(false)
    expect(seasonDetails(view, response, 1)).toMatchObject({
      matched: true,
      players: [{ pi: null }],
    })
    expect(seasonDetails(view, response, 9)).toBeNull()
  })
})
