import { describe, expect, it } from "vitest"

import { battleSkulls, bestTeamPower, hreRaidPoints } from "./hre-battle-points"

const scoring = {
  perEnergy: 3,
  perSkull: 1,
  perSkullLightning: 1,
  enemyPowerTable: [
    5_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000,
  ],
}
/** Adeptus Mechanicus Extremis, battle 9. */
const extremis9 = { energyCost: 6, enemyPower: 132_355 }

describe("battleSkulls", () => {
  it.each([
    [49, 1],
    [50, 2],
    [84, 2],
    [85, 3],
    [119, 3],
    [120, 4],
    [900, 4],
  ])("shows %i%% of the team's power as %i skulls", (enemyPower, skulls) => {
    expect(battleSkulls(enemyPower, 100)).toBe(skulls)
  })
})

describe("bestTeamPower", () => {
  it("adds up the strongest characters that fit the slots", () => {
    expect(bestTeamPower(2, [10, 100, 50])).toBe(150)
    expect(bestTeamPower(5, [10, 100])).toBe(110)
  })
})

describe("hreRaidPoints", () => {
  it("pays the game's 30 maximum of Extremis battle 9 at 4 skulls", () => {
    expect(
      hreRaidPoints(scoring, {
        ...extremis9,
        skulls: 4,
        lightningVictory: true,
      })
    ).toBe(30)
  })

  it("counts the skulls the battle shows and an earlier Lightning Victory", () => {
    const raid = { ...extremis9, skulls: 2 }
    expect(hreRaidPoints(scoring, { ...raid, lightningVictory: true })).toBe(26)
    expect(hreRaidPoints(scoring, { ...raid, lightningVictory: false })).toBe(
      24
    )
  })
})
