import { describe, expect, it } from "vitest"

import {
  playerRef,
  readinessResponse,
  readinessRowOf,
} from "@/test/fixtures/guild-raid-pages"
import { raidAccessFlags } from "@/entities/guild-raid/performance"

import {
  burnedText,
  readinessFor,
  nextReadinessSort,
  readinessRow,
  readinessTiles,
  sortReadiness,
  usedComps,
} from "./readiness-view"

const row = (...args: Parameters<typeof readinessRowOf>) =>
  readinessRow(readinessRowOf(...args))
const labels = (rows: { player: { label: string | null } }[]) =>
  rows.map((item) => item.player.label)
const totals = (overrides = {}) => {
  const response = readinessResponse([], overrides)
  if (!response.totals) throw new Error("no totals")
  return response.totals
}

describe("readinessFor", () => {
  it("leaves out what a lowered level no longer shows, whatever is still cached", () => {
    const { players, totals: all } = readinessResponse([
      readinessRowOf("Abe", 3),
      readinessRowOf("Me", 2, { player: playerRef("Me", true) }),
    ])
    const at = (access: Parameters<typeof raidAccessFlags>[0]) => {
      const shown = readinessFor(
        { rows: players, totals: all },
        raidAccessFlags(access)
      )
      return [shown.rows.map((item) => item.player.label), shown.totals]
    }
    expect(at("WholeGuild")).toEqual([["Abe", "Me"], all])
    expect(at("OwnAndAggregates")).toEqual([["Me"], all])
    expect(at("Own")).toEqual([["Me"], null])
    expect(at("GuildAggregates")).toEqual([[], all])
  })
})

describe("readinessTiles", () => {
  it("reads the worked example, naming the capped at Whole guild only", () => {
    const rows = [row("Zed", 3), row("Abe", 3), row("Bo", 2), row("Cy", 3)]
    const tiles = readinessTiles(totals(), rows, true)
    expect(tiles.tokens).toEqual({
      held: 41,
      heldAtMost: 43,
      slots: 72,
      shared: 63,
      notShared: 3,
      noData: 6,
    })
    expect(tiles.bombs).toEqual({
      ready: 9,
      players: 23,
      assumed: 2,
      damage: { min: 126_000, average: 144_000, max: 162_000 },
      active: {
        ready: 4,
        fromMs: Date.parse("2026-12-22T12:00:00.000Z"),
        toMs: Date.parse("2026-12-22T13:00:00.000Z"),
        damage: { min: 56_000, average: 64_000, max: 72_000 },
      },
    })
    expect(tiles.capped).toEqual({
      count: 3,
      names: ["Abe", "Cy", "Zed"],
      burned: { season: 116, least: 27.04, most: 27.46 },
    })
    expect(readinessTiles(totals(), rows, false).capped.names).toEqual([])
  })
})

describe("readinessRow", () => {
  it("keeps the three states apart", () => {
    expect(row("A", 2)).toMatchObject({ state: "Shared", onlyYouSee: false })
    expect(row("B", null, { state: "NotShared" })).toMatchObject({
      tokens: null,
      bomb: null,
      onlyYouSee: false,
    })
    expect(row("C", null, { state: "NoData" }).tokens).toBeNull()
    const own = readinessRow({
      ...readinessRowOf("Me", 2, { state: "NotShared" }),
      player: {
        playerId: "me",
        label: "Me",
        isCaller: true,
        isFormer: false,
      },
    })
    expect(own.onlyYouSee).toBe(true)
    expect(own.tokens).toMatchObject({ current: 2, capped: false })
  })

  it("reads a full bucket as full, and a range as neither capped nor due", () => {
    expect(row("A", 3).tokens).toMatchObject({
      capped: true,
      next: { kind: "full" },
    })
    const unknown = row("B", 1, {
      tokens: {
        current: 1,
        atMost: 2,
        max: 3,
        nextAt: null,
        regenSeconds: 43_200,
      },
    })
    expect(unknown.tokens).toMatchObject({
      atMost: 2,
      capped: false,
      next: { kind: "unknown" },
    })
  })
})

describe("burnedText", () => {
  it("shows a range only when its ends read differently", () => {
    expect(burnedText({ least: 27.04, most: 27.46 }, "en", 0)).toBe("27")
    expect(burnedText({ least: 9.06, most: 11.1 }, "en", 1)).toBe("9.1–11.1")
    expect(burnedText({ least: 3.7, most: 3.7 }, "de", 1)).toBe("3,7")
    expect(burnedText({ least: 0, most: 0 }, "en", 1)).toBe("0")
  })
})

describe("sortReadiness", () => {
  const rows = [
    row("E", null, { state: "NoData" }),
    row("B", 1),
    row("D", null, { state: "NotShared" }),
    row("C", 2),
    row("A", 3),
  ]

  it("puts the capped first, then most tokens, and rows without figures last", () => {
    expect(labels(sortReadiness(rows))).toEqual(["A", "C", "B", "D", "E"])
  })

  it("breaks ties by the soonest token, then the label", () => {
    const tied = [row("Z", 2, {}, 60), row("Y", 2, {}, 60), row("X", 2, {}, 90)]
    expect(labels(sortReadiness(tied))).toEqual(["Y", "Z", "X"])
  })

  it("sorts a column both ways with the rows without figures still last", () => {
    expect(
      labels(sortReadiness(rows, { by: "tokens", direction: "asc" }))
    ).toEqual(["B", "C", "A", "D", "E"])
    expect(
      labels(sortReadiness(rows, { by: "player", direction: "desc" }))
    ).toEqual(["C", "B", "A", "D", "E"])
  })

  it("puts a range after the same count that is certain to be higher", () => {
    const range = row("R", 1)
    if (range.tokens) range.tokens.atMost = 2
    expect(labels(sortReadiness([row("B", 1), range, row("C", 2)]))).toEqual([
      "C",
      "R",
      "B",
    ])
  })

  it("sorts by burned tokens, the most first", () => {
    const burned = (label: string, least: number, most: number) =>
      row(label, 1, { burned: { least, most } })
    expect(
      labels(
        sortReadiness(
          [burned("A", 1, 1), burned("B", 4, 4), burned("C", 1, 3)],
          {
            by: "burned",
            direction: "desc",
          }
        )
      )
    ).toEqual(["B", "C", "A"])
  })

  it("cycles a header through its direction, the other and the default", () => {
    const first = nextReadinessSort(null, "tokens")
    expect(first).toEqual({ by: "tokens", direction: "desc" })
    const second = nextReadinessSort(first, "tokens")
    expect(second).toEqual({ by: "tokens", direction: "asc" })
    expect(nextReadinessSort(second, "tokens")).toBeNull()
  })
})

describe("usedComps", () => {
  it("lists used comps in the catalog's order, an unknown one last", () => {
    const rows = [
      { compIds: ["New", "Neuro"] },
      { compIds: ["AdMech", "Neuro"] },
    ]
    expect(usedComps(rows, ["AdMech", "Custodes", "Neuro"])).toEqual([
      "AdMech",
      "Neuro",
      "New",
    ])
  })
})
