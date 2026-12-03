import { describe, expect, it } from "vitest"

import type {
  GuildRaidEnemySummary,
  GuildRaidPlayerFigures,
} from "@/entities/guild-raid/performance"

import {
  byEncounterHighestFirst,
  encounterRows,
  highestFirst,
  leaderboardSections,
} from "./leaderboard-view"

const enemy = (
  difficulty: "Legendary" | "Mythic",
  set: number,
  encounterIndex: number
) => ({
  difficulty,
  set,
  encounterIndex,
  id: `${difficulty}-${set}-${encounterIndex}`,
})

describe("encounterRows", () => {
  it("puts the highest set first, each as left prime, boss, right prime", () => {
    const rows = encounterRows([
      enemy("Legendary", 1, 0),
      enemy("Legendary", 0, 2),
      enemy("Legendary", 0, 0),
      enemy("Legendary", 0, 1),
      enemy("Mythic", 0, 0),
    ])

    expect(
      rows.map((row) => [row.left?.id, row.boss?.id, row.right?.id])
    ).toEqual([
      [undefined, "Mythic-0-0", undefined],
      [undefined, "Legendary-1-0", undefined],
      ["Legendary-0-1", "Legendary-0-0", "Legendary-0-2"],
    ])
  })

  it("keeps a set whose boss has no hits for its primes", () => {
    const [row] = encounterRows([enemy("Legendary", 2, 1)])

    expect(row).toMatchObject({ boss: null, right: null })
    expect(row?.left?.id).toBe("Legendary-2-1")
  })
})

describe("highestFirst", () => {
  it("sorts the highest set first: Mythic before Legendary, the higher set first", () => {
    const sorted = [
      enemy("Legendary", 1, 0),
      enemy("Mythic", 2, 0),
      enemy("Legendary", 0, 0),
      enemy("Mythic", 0, 0),
    ].toSorted(highestFirst)

    expect(sorted.map((item) => item.id)).toEqual([
      "Mythic-2-0",
      "Mythic-0-0",
      "Legendary-1-0",
      "Legendary-0-0",
    ])
  })
})

describe("byEncounterHighestFirst", () => {
  it("puts the highest set first, each boss before its primes", () => {
    const sorted = [
      enemy("Legendary", 3, 2),
      enemy("Legendary", 4, 0),
      enemy("Legendary", 3, 0),
      enemy("Mythic", 0, 1),
      enemy("Mythic", 0, 0),
    ].toSorted(byEncounterHighestFirst)

    expect(sorted.map((item) => item.id)).toEqual([
      "Mythic-0-0",
      "Mythic-0-1",
      "Legendary-4-0",
      "Legendary-3-0",
      "Legendary-3-2",
    ])
  })
})

describe("leaderboardSections", () => {
  const card = (
    difficulty: "Legendary" | "Mythic",
    set: number,
    encounterIndex: number,
    damages: number[]
  ) =>
    ({
      difficulty,
      set,
      encounterIndex,
      unitSetId: "boss",
      topHits: damages.map((damage) => ({ damage, units: null, player: null })),
    }) as unknown as GuildRaidEnemySummary

  const enemies = [
    card("Legendary", 4, 0, [300]),
    card("Mythic", 1, 0, [500]),
    card("Mythic", 1, 1, [200]),
    card("Legendary", 3, 0, []),
  ]

  it("keeps the enemies with top hits, bosses highest set first, then the primes", () => {
    const { bosses, primes, withHits } = leaderboardSections(
      enemies,
      null,
      false
    )

    expect(withHits).toHaveLength(3)
    expect(bosses.map((boss) => `${boss.difficulty}${boss.set}`)).toEqual([
      "Mythic1",
      "Legendary4",
    ])
    expect(primes).toHaveLength(1)
  })

  it("puts the caller's own best in place of the guild's top hits at Own hits only", () => {
    const ownRow = {
      player: { playerId: "me", label: "Me", isCaller: true, isFormer: false },
      enemies: [
        { difficulty: "Legendary", set: 4, encounterIndex: 0, maxDamage: 250 },
      ],
    } as unknown as GuildRaidPlayerFigures

    const { topOf, withHits } = leaderboardSections(enemies, ownRow, true)

    expect(withHits).toHaveLength(1)
    expect(topOf(withHits[0]!)).toEqual([
      { damage: 250, units: null, player: ownRow.player },
    ])
  })
})
