import { describe, expect, it } from "vitest"

import { hreDailyPoints } from "./hre-daily-points"

describe("hreDailyPoints", () => {
  it("adds the energy, Arena and Guild Raid tokens of a day", () => {
    // 538 × 4 + 9 × 30 + 2 × 40
    const daily = hreDailyPoints(538)
    expect(daily.sources.map(({ id, points }) => [id, points])).toEqual([
      ["energy", 2152],
      ["arena", 270],
      ["guildRaid", 80],
    ])
    expect(daily.total).toBe(2502)
  })
})
