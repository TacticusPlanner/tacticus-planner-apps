import { describe, expect, it } from "vitest"

import type { GuildRaidHit } from "@/entities/guild-raid/performance"

import { defaultHitSort, nextHitSort, sortHits } from "./hit-sort"

const hit = (label: string, damage: number, completedAt: string) =>
  ({
    player: { playerId: label, label, isCaller: false, isFormer: false },
    damageDealt: damage,
    completedAt,
    remainingHp: 0,
    difficulty: "Legendary",
    set: 0,
    encounterIndex: 0,
    unitSetId: "boss",
    units: [],
  }) as unknown as GuildRaidHit

const hits = [
  hit("Bea", 100, "2026-11-28T10:00:00Z"),
  hit("Abe", 300, "2026-11-28T09:00:00Z"),
  hit("Cid", 200, "2026-11-28T11:00:00Z"),
]

describe("hit sort", () => {
  it("starts by damage for one target and newest first for every hit", () => {
    expect(
      sortHits(hits, defaultHitSort(true), new Map()).map((h) => h.damageDealt)
    ).toEqual([300, 200, 100])
    expect(
      sortHits(hits, defaultHitSort(false), new Map()).map(
        (h) => h.player.label
      )
    ).toEqual(["Cid", "Bea", "Abe"])
  })

  it("flips the current column, starts names A to Z and figures highest first", () => {
    const byDamage = defaultHitSort(true)

    expect(nextHitSort(byDamage, "damage")).toEqual({
      key: "damage",
      descending: false,
    })
    expect(nextHitSort(byDamage, "player")).toEqual({
      key: "player",
      descending: false,
    })
    expect(nextHitSort(byDamage, "hp")).toEqual({ key: "hp", descending: true })
    expect(
      sortHits(hits, nextHitSort(byDamage, "player"), new Map()).map(
        (h) => h.player.label
      )
    ).toEqual(["Abe", "Bea", "Cid"])
  })

  it("ranks vs avg by the enemy's average, hits without one last", () => {
    const sorted = sortHits(
      hits,
      { key: "vsAvg", descending: true },
      new Map([["Legendary:0:0", 200]])
    )

    expect(sorted.map((h) => h.damageDealt)).toEqual([300, 200, 100])
    expect(
      sortHits(hits, { key: "vsAvg", descending: true }, new Map()).map(
        (h) => h.damageDealt
      )
    ).toEqual([100, 300, 200])
  })
})
