import { describe, expect, it } from "vitest"

import { allowedFactionsPreview } from "./allowed-factions-chip.model"

const nameOf = (faction: string) => faction.toUpperCase()

describe("allowedFactionsPreview", () => {
  it("shows the first three by name and counts the rest", () => {
    const preview = allowedFactionsPreview(
      new Set(["orks", "eldar", "necrons", "tau", "chaos"]),
      nameOf
    )
    expect(preview.shown.map((entry) => entry.faction)).toEqual([
      "chaos",
      "eldar",
      "necrons",
    ])
    expect(preview.more).toBe(2)
    expect(preview.all).toHaveLength(5)
  })

  it("shows a list one over the limit whole", () => {
    const preview = allowedFactionsPreview(
      new Set(["orks", "eldar", "necrons", "tau"]),
      nameOf
    )
    expect(preview.shown).toHaveLength(4)
    expect(preview.more).toBe(0)
  })

  it("shows one icon on a phone", () => {
    const preview = allowedFactionsPreview(
      new Set(["orks", "eldar", "necrons"]),
      nameOf,
      1
    )
    expect(preview.shown.map((entry) => entry.faction)).toEqual(["eldar"])
    expect(preview.more).toBe(2)
  })

  it("keeps the given order when ordered", () => {
    const preview = allowedFactionsPreview(
      new Set(["tau", "orks", "eldar"]),
      nameOf,
      1,
      true
    )
    expect(preview.all.map((entry) => entry.faction)).toEqual([
      "tau",
      "orks",
      "eldar",
    ])
    expect(preview.shown.map((entry) => entry.faction)).toEqual(["tau"])
  })
})
