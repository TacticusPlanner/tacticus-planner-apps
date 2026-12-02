import { describe, expect, it } from "vitest"

import type { GuildRaidHit } from "@/entities/guild-raid/performance"

import {
  applyHitFilters,
  EMPTY_HIT_FILTERS,
  fromLocalInput,
  hasHitFilters,
  parseHitFilters,
  toLocalInput,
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

  it("converts between a datetime-local value and an instant", () => {
    const iso = fromLocalInput("2026-11-28T10:30")
    expect(iso).not.toBeNull()
    expect(toLocalInput(iso)).toBe("2026-11-28T10:30")
    expect(fromLocalInput("")).toBeNull()
    expect(toLocalInput(null)).toBe("")
  })
})
