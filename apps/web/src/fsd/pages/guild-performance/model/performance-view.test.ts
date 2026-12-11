import { describe, expect, it } from "vitest"

import type {
  GuildRaidHit,
  GuildRaidPlayerFigures,
  GuildRaidSummary,
} from "@/entities/guild-raid/performance"

import {
  byEfficiency,
  byEncounterOrder,
  maxPercent,
  perEnemy,
  playerCharts,
  playerDetail,
  scalePosition,
  stripPosition,
} from "./performance-view"

type Enemy = NonNullable<GuildRaidSummary["enemies"]>[number]
type PlayerEnemy = GuildRaidPlayerFigures["enemies"][number]

const ref = (id: string) => ({
  playerId: id,
  label: id,
  isCaller: false,
  isFormer: false,
})

const enemy = (
  unitSetId: string,
  set: number,
  averageDamage: number,
  maxDamage: number | null = averageDamage * 2
): Enemy => ({
  unitSetId,
  difficulty: "Legendary",
  encounterType: "Boss",
  bossId: unitSetId,
  set,
  encounterIndex: 0,
  hits: 10,
  players: 5,
  averageDamage,
  maxDamage,
  topHits: [],
})

const playerEnemy = (
  source: Enemy,
  averageDamage: number,
  pi: number | null,
  maxDamage = averageDamage
): PlayerEnemy => ({
  unitSetId: source.unitSetId,
  difficulty: source.difficulty,
  set: source.set,
  encounterIndex: source.encounterIndex,
  hits: 2,
  averageDamage,
  maxDamage,
  pi,
})

const row = (
  id: string,
  figures: Partial<GuildRaidPlayerFigures>
): GuildRaidPlayerFigures => ({
  player: ref(id),
  hits: 10,
  bombs: 0,
  damage: 0,
  averageDamage: 0,
  maxDamage: 0,
  pi: 1,
  enemies: [],
  ...figures,
})

const summary = (overrides: Partial<GuildRaidSummary>): GuildRaidSummary =>
  ({
    season: 114,
    seasons: [],
    filter: {
      bosses: [],
      automatic: true,
      encounters: "Boss",
      damage: "Battle",
      kills: "Exclude",
      excludedPlayers: [],
    },
    availableBosses: [],
    totals: null,
    overall: null,
    enemies: [],
    loops: null,
    comps: null,
    players: [],
    ...overrides,
  }) as GuildRaidSummary

describe("playerCharts", () => {
  // The spec's worked example.
  const worked = summary({
    overall: {
      hits: 20,
      players: 2,
      averageDamage: 1_300_000,
      maxDamage: 3_000_000,
      topHits: [],
    },
    players: [
      row("A", {
        pi: 1.17,
        averageDamage: 1_420_000,
        damage: 38_200_000,
        maxDamage: 2_580_000,
      }),
      row("B", {
        pi: 0.83,
        averageDamage: 1_180_000,
        damage: 41_400_000,
        maxDamage: 3_000_000,
      }),
    ],
  })

  it("computes the spec's worked example", () => {
    const charts = playerCharts(worked)!

    expect(charts.fairShare).toBe(39_800_000)
    const view = (kind: keyof typeof charts.charts) =>
      charts.charts[kind].rows.map((entry) => [
        entry.player.playerId,
        Math.round((entry.ratio - 1) * 100),
        entry.band,
      ])
    expect(view("pi")).toEqual([
      ["A", 17, "around"],
      ["B", -17, "around"],
    ])
    expect(view("average")).toEqual([
      ["A", 9, "around"],
      ["B", -9, "around"],
    ])
    expect(view("total")).toEqual([
      ["B", 4, "around"],
      ["A", -4, "around"],
    ])
    expect(
      charts.charts.max.rows.map((entry) => [
        entry.player.playerId,
        maxPercent(entry.value),
        entry.band,
      ])
    ).toEqual([
      ["B", 100, null],
      ["A", 86, null],
    ])
    expect(charts.charts.pi.baseline).toBe(1)
    expect(charts.charts.average.baseline).toBe(1_300_000)
    // Max % prints the max its bars are measured against: this summary's, exclusions applied.
    expect(charts.charts.max.reference).toBe(3_000_000)
    expect(charts.charts.average.reference).toBe(1_300_000)
  })

  it("leaves out a player without a PI and needs two players", () => {
    expect(
      playerCharts(
        summary({
          players: [row("A", { pi: 1.1 }), row("B", { pi: null })],
        })
      )
    ).toBeNull()
    expect(playerCharts(summary({ players: [] }))).toBeNull()
  })
})

describe("the breakdown", () => {
  const mortarion = enemy("mortarion", 0, 1_000_000)
  const magnus = enemy("magnus", 1, 1_000_000)
  const ghazghkull = enemy("ghazghkull", 2, 1_000_000)
  const players = [
    row("A", {
      // Neither best first nor in fight order, so both orders have to sort.
      enemies: [
        playerEnemy(ghazghkull, 1_000_000, 1),
        playerEnemy(magnus, 1_300_000, 1.3),
        playerEnemy(mortarion, 700_000, 0.7),
      ],
    }),
    row("B", { pi: 0.9, enemies: [playerEnemy(magnus, 1_000_000, 0.95)] }),
  ]
  const data = summary({ enemies: [mortarion, magnus, ghazghkull], players })

  it("orders a player's chips best first By token efficiency", () => {
    const [first] = byEfficiency(players)
    expect(
      first?.chips.map((chip) => [chip.enemy.unitSetId, chip.band])
    ).toEqual([
      ["magnus", "above"],
      ["ghazghkull", "around"],
      ["mortarion", "below"],
    ])
  })

  it("orders chips in fight order By encounter order", () => {
    const [first] = byEncounterOrder(players, data)
    expect(first?.chips.map((chip) => chip.enemy.unitSetId)).toEqual([
      "mortarion",
      "magnus",
      "ghazghkull",
    ])
  })

  it("splits each encounter's players into the three bands Per boss/prime", () => {
    const rows = perEnemy(players, data)
    expect(
      rows.map((entry) => [
        entry.enemy.unitSetId,
        entry.above.map((player) => player.playerId),
        entry.around.map((player) => player.playerId),
        entry.below.map((player) => player.playerId),
      ])
    ).toEqual([
      ["mortarion", [], [], ["A"]],
      ["magnus", ["A"], ["B"], []],
      ["ghazghkull", [], ["A"], []],
    ])
  })
})

describe("playerDetail", () => {
  const magnus = enemy("magnus", 0, 1_000_000, 4_000_000)
  const hit = (playerId: string, damage: number, remainingHp = 1) =>
    ({
      player: ref(playerId),
      difficulty: "Legendary",
      set: 0,
      encounterIndex: 0,
      damageDealt: damage,
      remainingHp,
      completedAt: `2026-11-20T10:00:0${damage % 10}Z`,
    }) as GuildRaidHit

  const data = summary({
    enemies: [magnus],
    players: [
      row("A", {
        pi: 1.4,
        enemies: [playerEnemy(magnus, 1_400_000, 1.4, 2_400_000)],
      }),
      row("B", { pi: 0.8 }),
      row("C", { pi: 1.1 }),
    ],
  })

  it("places the spec's two hits at +50% and the +100% end", () => {
    const detail = playerDetail(data, "A", [
      hit("A", 1_500_000),
      hit("A", 2_400_000, 0),
      hit("B", 900_000),
    ])!

    expect(detail.dots.map((dot) => [dot.position, dot.kill])).toEqual([
      [stripPosition(0.5), false],
      [1, true],
    ])
    expect(stripPosition(0.5)).toBeCloseTo(2 / 3)
    expect(stripPosition(-0.9)).toBe(0)
  })

  it("ranks by PI and compares each encounter with the guild", () => {
    const detail = playerDetail(data, "C", [])!
    expect([detail.rank, detail.of]).toEqual([2, 3])

    const [bar] = playerDetail(data, "A", [])!.bars
    expect(bar).toMatchObject({
      average: 1_400_000,
      guildAverage: 1_000_000,
      band: "above",
      maxFraction: 0.6,
    })
  })

  it("has no rank where the caller sees only their own row, and no max without the guild's", () => {
    const own = summary({
      enemies: [{ ...magnus, maxDamage: null }],
      players: [row("A", { enemies: [playerEnemy(magnus, 800_000, 0.8)] })],
    })
    const detail = playerDetail(own, "A", [])!

    expect(detail.rank).toBeNull()
    expect(detail.bars[0]?.maxFraction).toBeNull()
    expect(playerDetail(own, "missing", [])).toBeNull()
  })
})

describe("scalePosition", () => {
  it("puts a PI on the 0.5–1.5 member scale", () => {
    expect(scalePosition(1)).toBe(0.5)
    expect(scalePosition(1.09)).toBeCloseTo(0.59)
    expect(scalePosition(2)).toBe(1)
    expect(scalePosition(0.2)).toBe(0)
  })
})
