import { describe, expect, it } from "vitest"

import { dropOdds, splitEnemies } from "./quest-battles"
import type { QuestBattle } from "./quest-battles"
import { clearsEasily, estimateVerdict } from "./quest-estimates"
import { questPickerHeroes, questRunStatus } from "./quest-schedule"
import type { QuestScheduleEntry } from "./quest-schedule"
import { createScoreEventGate } from "./quest-score-events"
import { tierToImprove } from "./quest-score"

describe("splitEnemies", () => {
  it("keeps pickups apart and counts the enemies' units", () => {
    const battle = {
      enemies: [
        { id: "spaceMarine", count: 3 },
        { id: "powupHeal", count: 1 },
        { id: "barrel", count: 2 },
        { id: "chaosCultist", count: 4 },
      ],
    }
    const kinds = new Map([["barrel", { kind: "object" as const }]])
    const { enemies, pickups, enemyCount } = splitEnemies(battle, (id) =>
      kinds.get(id)
    )
    expect(enemies.map((enemy) => enemy.id)).toEqual([
      "spaceMarine",
      "chaosCultist",
    ])
    expect(pickups.map((enemy) => enemy.id)).toEqual(["powupHeal", "barrel"])
    expect(enemyCount).toBe(7)
  })
})

const loot = (chanceNumerator: number, chanceDenominator: number) => ({
  loot: {
    upgradeId: "x" as QuestBattle["loot"]["upgradeId"],
    chanceNumerator,
    chanceDenominator,
  },
})

describe("dropOdds", () => {
  it("is the rate per win, 0 without a rate", () => {
    expect(dropOdds(loot(3, 4))).toBe(0.75)
    expect(dropOdds(loot(0, 0))).toBe(0)
  })
})

describe("tierToImprove", () => {
  const battles = [{ number: 1 }, { number: 2 }, { number: 3 }]
  it("counts recorded battles below their maximum", () => {
    const score = {
      battles: [
        { number: 1, points: 600, max: 600 },
        { number: 2, points: 100, max: 500 },
        { number: 3, points: 0, max: 500 },
      ],
    }
    expect(tierToImprove(battles, score)).toBe(2)
  })

  it("is null without a score", () => {
    expect(tierToImprove(battles, null)).toBeNull()
  })
})

describe("estimateVerdict", () => {
  it("reads fails, close, easy and clears", () => {
    expect(
      estimateVerdict({ clears: false, margin: -0.2, marginal: false })
    ).toBe("fails")
    expect(
      estimateVerdict({ clears: true, margin: 0.05, marginal: true })
    ).toBe("close")
    expect(estimateVerdict({ clears: true, margin: 1, marginal: false })).toBe(
      "easy"
    )
    expect(
      estimateVerdict({ clears: true, margin: 0.4, marginal: false })
    ).toBe("clears")
    expect(clearsEasily({ clears: false, margin: 3 })).toBe(false)
  })
})

describe("questPickerHeroes / questRunStatus", () => {
  const schedule: QuestScheduleEntry[] = [
    {
      heroId: "b",
      startUtc: "2026-11-11T00:00:00Z",
      endUtc: "2026-11-14T00:00:00Z",
      status: "past",
    },
    {
      heroId: "c",
      startUtc: "2026-12-16T00:00:00Z",
      endUtc: "2026-12-19T00:00:00Z",
      status: "live",
    },
  ]

  it("orders heroes by calendar run, heroes with no run last", () => {
    const heroes = questPickerHeroes(
      [{ id: "a" }, { id: "c" }, { id: "b" }],
      schedule
    )
    expect(heroes.map((hero) => [hero.id, hero.run?.status])).toEqual([
      ["b", "past"],
      ["c", "live"],
      ["a", undefined],
    ])
  })

  it("names a hero's status, none without a run", () => {
    expect(questRunStatus(schedule, "c")).toBe("live")
    expect(questRunStatus(schedule, "a")).toBe("none")
  })
})

describe("createScoreEventGate", () => {
  it("lets one event through per quest, battle and field", () => {
    const first = createScoreEventGate()
    expect(first("nubari", 4, "lightning")).toBe(true)
    expect(first("nubari", 4, "lightning")).toBe(false)
    expect(first("nubari", 4, "medals")).toBe(true)
    expect(first("nubari", 5, "lightning")).toBe(true)
    expect(first("other", 4, "lightning")).toBe(true)
    expect(first(null, 6, "medals")).toBe(false)
  })
})
