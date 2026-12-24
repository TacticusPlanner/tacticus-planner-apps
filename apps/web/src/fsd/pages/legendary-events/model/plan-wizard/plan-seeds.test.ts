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
        { unitId: "ultraCalgar", rank: "Gold2", own: false },
        { unitId: "ultraCalgar", rank: "Gold3", own: false },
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
        { unitId: "ultraCalgar", rank: "Gold2", own: false },
        { unitId: "ultraTitus", rank: "Gold2", own: false },
        { unitId: "bloodDante", rank: "Gold1", own: false },
        { unitId: "darkaAzrael", rank: null, own: false },
      ],
      new Set(["ultraTitus"])
    )
    expect(seeds.map(seedOf)).toEqual([
      { unitId: "ultraCalgar", rank: "Diamond1" },
    ])
  })

  it("keeps a created one behind the player's own of its unit only while that one is the same", () => {
    const created = [
      { unitId: "ultraCalgar", rank: "Gold2", own: true },
      { unitId: "ultraCalgar", rank: "Gold3", own: false },
    ] as const
    const ranks = (own: Parameters<typeof upgradeSeeds>[1]) =>
      upgradeSeeds(inputs, own, created, NONE).map((seed) => seedOf(seed).rank)
    expect(ranks([{ unitId: "ultraCalgar", rank: "Gold2" }])).toEqual([
      "Gold2",
      "Gold3",
    ])
    expect(ranks([{ unitId: "ultraCalgar", rank: "Diamond1" }])).toEqual([
      "Diamond1",
    ])
    // Taken out again: what continued from it goes with it.
    expect(ranks([])).toEqual([])
  })
})
