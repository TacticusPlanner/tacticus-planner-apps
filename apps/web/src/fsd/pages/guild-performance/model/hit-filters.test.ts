import { describe, expect, it } from "vitest"

import type { GuildRaidHit } from "@/entities/guild-raid/performance"

import {
  applyHitFilters,
  EMPTY_HIT_FILTERS,
  fromLocalInput,
  hasHitFilters,
  hitFilterColumns,
  keepHidden,
  parseHitFilters,
  toLocalInput,
  withinColumns,
  writeHitFilters,
} from "./hit-filters"

const hit = (
  playerId: string,
  completedAt: string,
  units: string[],
  encounterIndex = 0
) =>
  ({
    player: { playerId, label: playerId, isCaller: false, isFormer: false },
    difficulty: "Legendary",
    set: 2,
    encounterIndex,
    completedAt,
    units: units.map((unitId, position) => ({
      unitId,
      kind: "hero",
      position,
      power: 1,
    })),
  }) as unknown as GuildRaidHit

const hits = [
  hit("a", "2026-11-28T10:00:00Z", ["calgar", "titus"]),
  hit("b", "2026-11-29T10:00:00Z", ["calgar"], 1),
  hit("a", "2026-11-30T10:00:00Z", ["titus"], 2),
]

describe("hit filters", () => {
  it("round-trips through the URL and leaves empty filters out", () => {
    const params = new URLSearchParams("season=114")
    writeHitFilters(params, {
      players: ["a", "b"],
      targets: ["Legendary:2:1"],
      from: "2026-11-28T00:00:00.000Z",
      until: null,
      units: ["calgar"],
    })

    expect(params.get("until")).toBeNull()
    expect(parseHitFilters(params)).toEqual({
      players: ["a", "b"],
      targets: ["Legendary:2:1"],
      from: "2026-11-28T00:00:00.000Z",
      until: null,
      units: ["calgar"],
    })
    const empty = new URLSearchParams()
    writeHitFilters(empty, EMPTY_HIT_FILTERS)
    expect(empty.toString()).toBe("")
  })

  it("drops an unreadable time and repeated ids from the URL", () => {
    expect(
      parseHitFilters(new URLSearchParams("from=soon&hp=a,a,,b"))
    ).toMatchObject({ from: null, players: ["a", "b"] })
  })

  it("keeps hits by any listed player and target, inside the time range, whose team holds every unit", () => {
    expect(applyHitFilters(hits, EMPTY_HIT_FILTERS)).toBe(hits)
    expect(
      applyHitFilters(hits, { ...EMPTY_HIT_FILTERS, players: ["a"] })
    ).toEqual([hits[0], hits[2]])
    expect(
      applyHitFilters(hits, {
        ...EMPTY_HIT_FILTERS,
        targets: ["Legendary:2:1", "Legendary:2:2"],
      })
    ).toEqual([hits[1], hits[2]])
    expect(
      applyHitFilters(hits, {
        ...EMPTY_HIT_FILTERS,
        from: "2026-11-29T00:00:00Z",
        until: "2026-11-29T23:59:00Z",
      })
    ).toEqual([hits[1]])
    expect(
      applyHitFilters(hits, {
        ...EMPTY_HIT_FILTERS,
        units: ["calgar", "titus"],
      })
    ).toEqual([hits[0]])
    expect(hasHitFilters({ ...EMPTY_HIT_FILTERS, until: "x" })).toBe(true)
  })

  it("takes the whole last minute: until 12:30 keeps a hit at 12:30:40", () => {
    const late = hit("a", "2026-11-29T12:30:40Z", [])
    const after = hit("a", "2026-11-29T12:31:00Z", [])

    expect(
      applyHitFilters([late, after], {
        ...EMPTY_HIT_FILTERS,
        until: "2026-11-29T12:30:00Z",
      })
    ).toEqual([late])
  })

  it("converts between a datetime-local value and an instant", () => {
    const iso = fromLocalInput("2026-11-28T10:30")
    expect(iso).not.toBeNull()
    expect(toLocalInput(iso)).toBe("2026-11-28T10:30")
    expect(fromLocalInput("")).toBeNull()
    expect(toLocalInput(null)).toBe("")
  })
})

describe("hitFilterColumns", () => {
  it("shows Player only to someone who sees others, with more than one player", () => {
    expect(hitFilterColumns(hits, true)).toEqual([
      "player",
      "target",
      "time",
      "team",
    ])
    expect(hitFilterColumns(hits, false)).toEqual(["target", "time", "team"])
    expect(hitFilterColumns([hits[0]!, hits[2]!], true)).not.toContain("player")
  })

  it("drops Target on one encounter and Team without units", () => {
    expect(
      hitFilterColumns([hit("a", "2026-11-28T10:00:00Z", [])], true)
    ).toEqual(["time"])
  })
})

describe("keepHidden", () => {
  it("keeps a hidden column's stored filter when a shown one changes", () => {
    const stored = { ...EMPTY_HIT_FILTERS, targets: ["Legendary:2:0"] }
    const next = { ...EMPTY_HIT_FILTERS, players: ["b"] }
    expect(keepHidden(next, stored, ["player", "time"])).toEqual({
      ...EMPTY_HIT_FILTERS,
      players: ["b"],
      targets: ["Legendary:2:0"],
    })
  })
})

describe("withinColumns", () => {
  it("keeps only the filters of the shown columns", () => {
    const filters = {
      players: ["a"],
      targets: ["Legendary:2:1"],
      from: "2026-11-28T00:00:00Z",
      until: null,
      units: ["calgar"],
    }
    expect(withinColumns(filters, ["time"])).toEqual({
      ...EMPTY_HIT_FILTERS,
      from: "2026-11-28T00:00:00Z",
    })
    expect(
      withinColumns(filters, ["player", "target", "time", "team"])
    ).toEqual(filters)
  })
})
