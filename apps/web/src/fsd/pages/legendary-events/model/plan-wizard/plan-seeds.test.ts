import { describe, expect, it } from "vitest"

import { seedOf, seedRanks, upgradeSeeds } from "./plan-seeds"
import { planInputs } from "./plan.fixtures"

const NONE: ReadonlySet<string> = new Set()
// The fixture roster is Epic Gold1.
const inputs = planInputs()

describe("seedRanks", () => {
  it("offers every released rank above the unit's own", () => {
    const ranks = seedRanks(inputs, "ultraCalgar")
    expect(ranks[0]).toBe("Gold2")
    expect(ranks).toContain("Diamond3")
  })

  it("offers a locked unit every rank", () => {
    expect(seedRanks(inputs, "blackAbaddon")).toContain("Gold1")
  })
})

describe("upgradeSeeds", () => {
  it("puts the player's own first and continues a unit's later one from its earlier one", () => {
    const seeds = upgradeSeeds(
      inputs,
      [{ unitId: "ultraTitus", rank: "Gold3" }],
      [
        { unitId: "ultraCalgar", rank: "Gold2" },
        { unitId: "ultraCalgar", rank: "Gold3" },
      ],
      NONE
    )
    expect(seeds.map(({ unitId, own }) => [unitId, own])).toEqual([
      ["ultraTitus", true],
      ["ultraCalgar", false],
      ["ultraCalgar", false],
    ])
    expect(
      seeds[2]!.steps.filter((step) => step.kind === "rank")
    ).toMatchObject([{ rank: "Gold3" }])
    expect(seeds.map(seedOf)).toEqual([
      { unitId: "ultraTitus", rank: "Gold3" },
      { unitId: "ultraCalgar", rank: "Gold2" },
      { unitId: "ultraCalgar", rank: "Gold3" },
    ])
  })

  it("drops created ones of units left out or given a rank by the player, and ranks already reached", () => {
    const seeds = upgradeSeeds(
      inputs,
      [{ unitId: "ultraCalgar", rank: "Diamond1" }],
      [
        { unitId: "ultraCalgar", rank: "Gold2" },
        { unitId: "ultraTitus", rank: "Gold2" },
        { unitId: "bloodDante", rank: "Gold1" },
        { unitId: "darkaAzrael", rank: null },
      ],
      new Set(["ultraTitus"])
    )
    expect(seeds.map(seedOf)).toEqual([
      { unitId: "ultraCalgar", rank: "Diamond1" },
    ])
  })
})
