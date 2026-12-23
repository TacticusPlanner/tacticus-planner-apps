import { describe, expect, it } from "vitest"

import { bombsNeeded, killChance, totalBombDamage } from "./kill-chance"

const damage = { lowest: 100, highest: 200 }

describe("killChance", () => {
  it("is certain only at the ends", () => {
    expect(killChance(200, 2, damage)).toBe(1)
    expect(killChance(201, 2, damage)).toBeLessThan(1)
    expect(killChance(400, 2, damage)).toBeCloseTo(0, 10)
    expect(killChance(401, 2, damage)).toBe(0)
    expect(killChance(1, 0, damage)).toBe(0)
  })

  it("follows the distribution of the summed rolls", () => {
    // One bomb: an even roll.
    expect(killChance(130, 1, damage)).toBeCloseTo(0.7, 10)
    // Two: a triangle, with an eighth of it above three quarters.
    expect(killChance(300, 2, damage)).toBeCloseTo(0.5, 10)
    expect(killChance(350, 2, damage)).toBeCloseTo(0.125, 10)
    // Three: a sixth lies above one of three.
    expect(killChance(400, 3, damage)).toBeCloseTo(5 / 6, 10)
  })

  it("agrees with 400,000 simulated volleys", () => {
    expect(
      killChance(140_000, 9, { lowest: 14_000, highest: 18_000 })
    ).toBeCloseTo(0.873, 2)
    expect(
      killChance(502_000, 30, { lowest: 14_349, highest: 18_955 })
    ).toBeCloseTo(0.37, 2)
  })

  it("stays exact and falling for a whole guild's bombs", () => {
    expect(killChance(50 * 150, 50, damage)).toBeCloseTo(0.5, 6)
    const chances = Array.from({ length: 51 }, (_, step) =>
      killChance(5_000 + step * 100, 50, damage)
    )
    expect(chances).toEqual(chances.toSorted((a, b) => b - a))
    // One standard deviation (√(50/12) rolls) above the mean, close to the normal 15.9%.
    expect(
      killChance(7_500 + 100 * Math.sqrt(50 / 12), 50, damage)
    ).toBeCloseTo(0.159, 2)
  })

  it("handles bombs that always do the same", () => {
    const same = { lowest: 100, highest: 100 }
    expect(killChance(300, 3, same)).toBe(1)
    expect(killChance(301, 3, same)).toBe(0)
  })
})

describe("bomb sums", () => {
  it("adds up the bot's example", () => {
    expect(totalBombDamage(16, { lowest: 14_340, highest: 18_960 })).toEqual({
      min: 229_440,
      average: 266_400,
      max: 303_360,
    })
    expect(bombsNeeded(114_211, { lowest: 14_340, highest: 18_960 })).toEqual({
      least: 7,
      most: 8,
    })
  })
})
