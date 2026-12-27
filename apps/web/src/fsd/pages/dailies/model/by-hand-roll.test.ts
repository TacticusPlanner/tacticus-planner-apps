import { unitIdSchema } from "@workspace/game-domain/schemas"
import { describe, expect, it } from "vitest"

import { rollTeams } from "./by-hand-roll"
import type { ByHandSearch } from "./by-hand-roll"

const id = (value: string) => unitIdSchema.parse(value)
const candidate = (name: string, power: number) => ({
  id: id(name),
  power,
  multiplier: 1,
})
const search: ByHandSearch = {
  slots: 3,
  maxPower: 100,
  candidates: [
    candidate("mythic", 90),
    candidate("gold", 60),
    candidate("silver", 45),
    candidate("bronze", 30),
    candidate("iron", 20),
    candidate("stoneA", 5),
    candidate("stoneB", 4),
    candidate("giant", 150),
  ],
  chanceOf: (team) => team.reduce((total, unit) => total + unit.power, 0) / 100,
}

/** The same numbers on every run. */
function seeded(seed = 1) {
  let state = seed
  return () => {
    state = (state * 16_807) % 2_147_483_647
    return state / 2_147_483_647
  }
}
const roll = (options: Partial<Parameters<typeof rollTeams>[1]> = {}) =>
  rollTeams(search, {
    locked: new Set(),
    allowed: () => true,
    random: seeded(),
    ...options,
  })
const names = (options?: Parameters<typeof roll>[0]) =>
  roll(options).teams.map((team) => team.units.map((unit) => unit.id))

describe("rollTeams", () => {
  it("rolls different teams within the power and slots, safest first", () => {
    const { teams, fair } = roll()
    expect(fair).toBe(true)
    expect(teams).toHaveLength(3)
    expect(new Set(teams.map(({ key }) => key)).size).toBe(3)
    for (const team of teams) {
      expect(team.power).toBeLessThanOrEqual(100)
      expect(team.units.length).toBeLessThanOrEqual(3)
      expect(team.chance).toBeGreaterThanOrEqual(0.5)
    }
    const chances = teams.map(({ chance }) => chance)
    expect(chances).toEqual(chances.toSorted((a, b) => b - a))
    // Led by different characters, so one strong hero with weak ones is among the choices.
    expect(new Set(teams.map(({ units }) => units[0]?.id)).size).toBe(3)
  })

  it("keeps the locked characters in every team, filters or not", () => {
    const teams = names({
      locked: new Set([id("mythic")]),
      allowed: (unit) => unit.startsWith("stone"),
    })
    expect(teams).toEqual([["mythic", "stoneA", "stoneB"]])
  })

  it("only fills the open slots with allowed characters", () => {
    const allowed = new Set<string>(["gold", "iron", "bronze"])
    for (const team of names({ allowed: (unit) => allowed.has(unit) }))
      expect(team.every((unit) => allowed.has(unit))).toBe(true)
  })

  it("avoids the teams on screen while others are left", () => {
    const first = roll()
    const shown = new Set(first.teams.map(({ key }) => key))
    const next = roll({ shown, random: seeded(7) })
    expect(next.teams.some(({ key }) => shown.has(key))).toBe(false)
  })

  it("offers the closest teams when none has a fair chance", () => {
    const { teams, fair } = roll({
      allowed: (unit) => unit.startsWith("stone"),
    })
    expect(fair).toBe(false)
    expect(teams.map(({ power }) => power)).toEqual([9])
  })

  it("has no team when the locked characters are too strong or nobody fits", () => {
    expect(names({ locked: new Set([id("mythic"), id("gold")]) })).toEqual([])
    expect(names({ allowed: (unit) => unit === "giant" })).toEqual([])
  })
})
