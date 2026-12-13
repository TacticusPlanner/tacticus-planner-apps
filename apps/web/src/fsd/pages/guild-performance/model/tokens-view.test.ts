import { describe, expect, it } from "vitest"

import type { GuildRaidTokens } from "@/entities/guild-raid/performance"

import {
  bandOf,
  effectiveTokenBands,
  nextTokensSort,
  seasonDay,
  sortTokensRows,
  tokensSlots,
  tokensView,
} from "./tokens-view"

const BANDS = { fullSpendAt: 26, warnBelow: 23 }
const empty = { tokens: null, bombs: null }
const player = (label: string, isCaller = false, isFormer = false) => ({
  playerId: `id-${label}`,
  label,
  isCaller,
  isFormer,
})
const season = (
  number: number,
  final: boolean,
  startsAt: string | null = null,
  endsAt: string | null = null
) => ({
  season: number,
  final,
  startsAt,
  endsAt,
  tokenDays: startsAt === null ? null : 14,
  tokensPerSeason: 28,
})

/** The API's worked example: 113 and 114 final, 115 live from 2026-12-02T10:00Z. */
const worked: GuildRaidTokens = {
  seasons: [
    season(113, true),
    season(114, true),
    season(115, false, "2026-12-02T10:00:00Z", "2026-12-15T10:00:00Z"),
  ],
  players: [
    {
      player: player("C"),
      cells: [{ tokens: 22, bombs: 0 }, empty, empty],
      averageTokens: 22,
      averageBombs: 0,
    },
    {
      player: player("A", true),
      cells: [
        { tokens: 28, bombs: 3 },
        { tokens: 24, bombs: 2 },
        { tokens: 12, bombs: 1 },
      ],
      averageTokens: 26,
      averageBombs: 2.5,
    },
    {
      player: player("B"),
      cells: [empty, { tokens: 20, bombs: 1 }, { tokens: 0, bombs: 0 }],
      averageTokens: 20,
      averageBombs: 1,
    },
  ],
  guild: {
    cells: [
      { tokens: 25, bombs: 1.5 },
      { tokens: 22, bombs: 1.5 },
      { tokens: 6, bombs: 0.5 },
    ],
    averageTokens: 23.5,
    averageBombs: 1.5,
  },
}

const DAY_9 = Date.parse("2026-12-10T18:00:00Z")
const LAST_DAY = Date.parse("2026-12-14T12:00:00Z")

describe("tokensView", () => {
  it("leaves former players out, and the guild row as the API counted it", () => {
    const view = tokensView(
      {
        ...worked,
        players: worked.players.map((row) =>
          row.player.label === "C"
            ? { ...row, player: player("C", false, true) }
            : row
        ),
      },
      BANDS,
      "Thresholds",
      DAY_9
    )

    expect(view.rows.map((row) => row.player.label)).toEqual(["A", "B"])
    expect(view.guild.tokens).toEqual([25, 22, 6])
  })

  it("lays out the worked example, sorted by label", () => {
    const view = tokensView(worked, BANDS, "Thresholds", DAY_9)

    expect(view.columns.map((column) => [column.season, column.live])).toEqual([
      [113, false],
      [114, false],
      [115, true],
    ])
    expect(view.rows.map((row) => row.player.label)).toEqual(["A", "B", "C"])
    const [a, b, c] = view.rows
    expect(a?.avgTokens.value).toBe(26)
    expect(a?.tokens.map((cell) => cell.value)).toEqual([28, 24, 12])
    expect(b?.tokens.map((cell) => cell.value)).toEqual([null, 20, 0])
    expect(c?.tokens.map((cell) => cell.value)).toEqual([22, null, null])
    // Empty cells carry no colour: the page hatches them.
    expect(c?.tokens[1]?.tone).toBeNull()
    expect(view.guild.tokens).toEqual([25, 22, 6])
    expect(view.guild.avgTokens).toBe(23.5)
    expect(view.maxTokens).toBe(28)
    expect(view.sameTokensPerSeason).toBe(true)
  })

  it("colours final seasons by the thresholds", () => {
    expect([27, 24, 20].map((value) => bandOf(value, BANDS))).toEqual([
      "above",
      "around",
      "below",
    ])
  })

  it("drops amber when the bands are equal", () => {
    const equal = { fullSpendAt: 25, warnBelow: 25 }
    expect([25, 24].map((value) => bandOf(value, equal))).toEqual([
      "above",
      "below",
    ])
    expect(tokensView(worked, equal, "Thresholds", DAY_9).legend).toEqual([
      { kind: "band", band: "above", from: 25, to: null },
      { kind: "band", band: "below", from: 0, to: 25 },
      { kind: "hatch" },
    ])
  })

  it("reads the legend for the bands in use", () => {
    expect(tokensView(worked, BANDS, "Thresholds", DAY_9).legend).toEqual([
      { kind: "band", band: "above", from: 26, to: null },
      { kind: "band", band: "around", from: 23, to: 25 },
      { kind: "band", band: "below", from: 0, to: 23 },
      { kind: "hatch" },
    ])
  })

  it("pro-rates the live column on day 9 of 13, counting the break day", () => {
    const view = tokensView(worked, BANDS, "Thresholds", DAY_9)
    const live = view.columns[2]

    expect(live?.day).toEqual({ n: 9, m: 13, d: 10, t: 14 })
    expect(live?.bands).toEqual({ fullSpendAt: 19, warnBelow: 16 })
    expect(view.rows[0]?.tokens[2]?.tone).toEqual({
      kind: "band",
      band: "below",
    })
    expect(
      [17, 19].map((value) => bandOf(value, live?.bands ?? BANDS))
    ).toEqual(["around", "above"])
    // Final seasons keep the full bands.
    expect(view.columns[0]?.bands).toEqual(BANDS)
  })

  it("uses the full bands on the last play day", () => {
    const live = tokensView(worked, BANDS, "Thresholds", LAST_DAY).columns[2]

    expect(live?.day).toEqual({ n: 13, m: 13, d: 14, t: 14 })
    expect(live?.bands).toEqual(BANDS)
  })

  it("uses the full bands for a live season without dates", () => {
    const undated = {
      ...worked,
      seasons: [season(113, true), season(114, true), season(115, false)],
    }
    const live = tokensView(undated, BANDS, "Thresholds", DAY_9).columns[2]

    expect(live?.day).toBeNull()
    expect(live?.bands).toEqual(BANDS)
  })

  it("clamps the bands to each season's tokens", () => {
    const small = {
      ...worked,
      seasons: worked.seasons.map((entry) => ({
        ...entry,
        tokensPerSeason: 20,
      })),
    }
    const view = tokensView(small, BANDS, "Thresholds", LAST_DAY)

    expect(view.columns[0]?.bands).toEqual({ fullSpendAt: 20, warnBelow: 20 })
    expect(view.bands).toEqual({ fullSpendAt: 20, warnBelow: 20 })
  })

  it("clamps each column against its own season, not the newest", () => {
    const mixed = {
      ...worked,
      seasons: worked.seasons.map((entry, index) => ({
        ...entry,
        tokensPerSeason: index === 0 ? 20 : 28,
      })),
    }
    const view = tokensView(mixed, BANDS, "Thresholds", LAST_DAY)

    expect(view.columns[0]?.bands).toEqual({ fullSpendAt: 20, warnBelow: 20 })
    expect(view.columns[1]?.bands).toEqual(BANDS)
    expect(view.maxTokens).toBe(28)
    expect(view.sameTokensPerSeason).toBe(false)
  })

  it("ramps each column from its lowest to its highest value in Gradient", () => {
    const view = tokensView(worked, BANDS, "Gradient", DAY_9)

    // Season 113: A 28 and C 22, B empty.
    expect(view.rows.map((row) => row.tokens[0]?.tone)).toEqual([
      { kind: "ramp", at: 1 },
      null,
      { kind: "ramp", at: 0 },
    ])
    // The live column is ramped too, without pro-rating: A 12, B 0.
    expect(view.rows[1]?.tokens[2]?.tone).toEqual({ kind: "ramp", at: 0 })
    // The Avg column ramps over itself: 26, 20, 22.
    expect(view.rows.map((row) => row.avgTokens.tone)).toEqual([
      { kind: "ramp", at: 1 },
      { kind: "ramp", at: 0 },
      { kind: "ramp", at: 1 / 3 },
    ])
    expect(view.legend).toEqual([{ kind: "ramp" }, { kind: "hatch" }])
  })

  it("colours every cell of a column with equal values green in Gradient", () => {
    const equal = {
      ...worked,
      players: worked.players.map((row) => ({
        ...row,
        cells: row.cells.map(() => ({ tokens: 28, bombs: 0 })),
      })),
    }
    const view = tokensView(equal, BANDS, "Gradient", DAY_9)

    expect(view.rows.map((row) => row.tokens[0]?.tone)).toEqual([
      { kind: "ramp", at: 1 },
      { kind: "ramp", at: 1 },
      { kind: "ramp", at: 1 },
    ])
  })

  it("never colours bombs", () => {
    const view = tokensView(worked, BANDS, "Thresholds", DAY_9)
    expect(
      view.rows.flatMap((row) => row.bombs.map((cell) => cell.tone))
    ).toEqual(Array.from({ length: 9 }, () => null))
    expect(view.rows[0]?.avgBombs).toEqual({ value: 2.5, tone: null })
  })
})

describe("sortTokensRows", () => {
  const view = tokensView(worked, BANDS, "Thresholds", DAY_9)
  const { rows, columns } = view
  const labels = (sorted: { player: { label: string | null } }[]) =>
    sorted.map((row) => row.player.label)

  it("sorts by a season highest first, empty cells last", () => {
    expect(
      labels(
        sortTokensRows(
          rows,
          { by: 114, direction: "desc", metric: "tokens" },
          columns
        )
      )
    ).toEqual(["A", "B", "C"])
  })

  it("keeps empty cells last when sorting lowest first", () => {
    expect(
      labels(
        sortTokensRows(
          rows,
          { by: 114, direction: "asc", metric: "tokens" },
          columns
        )
      )
    ).toEqual(["B", "A", "C"])
  })

  it("finds the season by its number when older seasons add columns", () => {
    // 114 moved one column right: the sort follows the season, not the position.
    const older = tokensView(
      {
        ...worked,
        seasons: [season(112, true), ...worked.seasons],
        players: worked.players.map((row) => ({
          ...row,
          cells: [empty, ...row.cells],
        })),
        guild: { ...worked.guild, cells: [empty, ...worked.guild.cells] },
      },
      BANDS,
      "Thresholds",
      DAY_9
    )
    expect(
      labels(
        sortTokensRows(
          older.rows,
          { by: 114, direction: "asc", metric: "tokens" },
          older.columns
        )
      )
    ).toEqual(["B", "A", "C"])
  })

  it("sorts by label when the season is no longer shown", () => {
    expect(
      labels(
        sortTokensRows(
          rows,
          { by: 100, direction: "desc", metric: "tokens" },
          columns
        )
      )
    ).toEqual(["A", "B", "C"])
  })

  it("sorts by the average", () => {
    expect(
      labels(
        sortTokensRows(
          rows,
          { by: "avg", direction: "asc", metric: "tokens" },
          columns
        )
      )
    ).toEqual(["B", "C", "A"])
  })

  it("sorts the Bombs table by bombs, not tokens", () => {
    // Averages: A 26 tokens / 2.5 bombs, B 20 / 1, C 22 / 0.
    const by = (metric: "tokens" | "bombs") =>
      labels(
        sortTokensRows(rows, { by: "avg", direction: "desc", metric }, columns)
      )
    expect(by("tokens")).toEqual(["A", "C", "B"])
    expect(by("bombs")).toEqual(["A", "B", "C"])
  })

  it("flips a header's sort on the second press", () => {
    const first = nextTokensSort({ by: "label" }, 114, "tokens")
    expect(first).toEqual({ by: 114, direction: "desc", metric: "tokens" })
    expect(nextTokensSort(first, 114, "tokens")).toEqual({
      by: 114,
      direction: "asc",
      metric: "tokens",
    })
    expect(
      nextTokensSort(
        { by: 114, direction: "asc", metric: "tokens" },
        114,
        "tokens"
      )
    ).toEqual({ by: 114, direction: "desc", metric: "tokens" })
    expect(nextTokensSort(first, "avg", "tokens")).toEqual({
      by: "avg",
      direction: "desc",
      metric: "tokens",
    })
    // The same column in the other table starts highest first.
    expect(nextTokensSort(first, 114, "bombs")).toEqual({
      by: 114,
      direction: "desc",
      metric: "bombs",
    })
  })
})

describe("tokensSlots", () => {
  const { columns } = tokensView(worked, BANDS, "Thresholds", DAY_9)

  it("puts loading seasons among the stored ones by number", () => {
    expect(
      tokensSlots(columns, [116, 112, 114]).map(
        (slot) => `${slot.kind === "pending" ? "~" : ""}${slot.season}`
      )
    ).toEqual(["~112", "113", "114", "115", "~116"])
  })

  it("keeps each stored season's index into the row cells", () => {
    expect(
      tokensSlots(columns, [110]).flatMap((slot) =>
        slot.kind === "stored" ? [slot.index] : []
      )
    ).toEqual([0, 1, 2])
  })
})

describe("seasonDay", () => {
  const live = {
    startsAt: "2026-12-02T10:00:00Z",
    endsAt: "2026-12-15T10:00:00Z",
  }

  it("counts the play day from the start", () => {
    expect(seasonDay(live, DAY_9)).toEqual({ n: 9, m: 13 })
    expect(seasonDay(live, Date.parse("2026-12-02T10:00:00Z"))).toEqual({
      n: 1,
      m: 13,
    })
  })

  it("is null without dates or once the season is over", () => {
    expect(seasonDay({ startsAt: null, endsAt: null }, DAY_9)).toBeNull()
    expect(seasonDay(live, Date.parse("2026-12-15T10:00:00Z"))).toBeNull()
  })
})

describe("effectiveTokenBands", () => {
  const guild = { fullSpendAt: 26, warnBelow: 23, allowPersonalBands: true }

  it("uses the viewer's own bands when allowed and set", () => {
    expect(
      effectiveTokenBands(guild, {
        colourBy: "Thresholds",
        fullSpendAt: 27,
        warnBelow: 23,
      })
    ).toEqual({ fullSpendAt: 27, warnBelow: 23, own: true })
  })

  it("uses the guild's bands when personal bands are off, keeping none of the stored ones", () => {
    expect(
      effectiveTokenBands(
        { ...guild, allowPersonalBands: false },
        { colourBy: "Thresholds", fullSpendAt: 27, warnBelow: 23 }
      )
    ).toEqual({ fullSpendAt: 26, warnBelow: 23, own: false })
  })

  it("uses the guild's bands when the viewer set none", () => {
    expect(
      effectiveTokenBands(guild, {
        colourBy: "Gradient",
        fullSpendAt: null,
        warnBelow: null,
      })
    ).toEqual({ fullSpendAt: 26, warnBelow: 23, own: false })
  })
})
