import { describe, expect, it } from "vitest"
import type { Progression, Rarity } from "@workspace/game-domain"

import type { TeamRoster } from "@/entities/team"

import { teamGoalUnits, teamHasGoalUnits } from "./team-goal-units"

const roster: TeamRoster = {
  characters: new Map([
    [
      "ultraCalgar",
      {
        progression: "Legendary:RedFiveStars" as Progression,
        rank: "Diamond1",
        abilityLevels: [40, 38],
      },
    ],
  ]),
  mows: new Map([
    [
      "ultraDreadnought",
      {
        progression: "Epic:RedTwoStars" as Progression,
        abilityLevels: [20, 18],
      },
    ],
  ]),
}

const rarities: Record<string, Rarity> = { ultraTitus: "Rare" }
const lookups = {
  name: (kind: string, unitId: string) => `${kind}:${unitId}`,
  initialRarity: (unitId: string) => rarities[unitId],
}

describe("teamGoalUnits", () => {
  it("lists characters (core then flex) and then MoWs, with owned units' current values", () => {
    const units = teamGoalUnits(
      {
        characterIds: ["ultraCalgar", "ultraTitus"],
        mowIds: ["ultraDreadnought"],
      },
      roster,
      lookups
    )
    expect(units).toEqual([
      {
        kind: "character",
        unitId: "ultraCalgar",
        name: "character:ultraCalgar",
        owned: true,
        progression: "Legendary:RedFiveStars",
        rank: "Diamond1",
        abilityLevels: [40, 38],
      },
      {
        kind: "character",
        unitId: "ultraTitus",
        name: "character:ultraTitus",
        owned: false,
        startProgression: "Rare:FourStars",
      },
      {
        kind: "mow",
        unitId: "ultraDreadnought",
        name: "mow:ultraDreadnought",
        owned: true,
        progression: "Epic:RedTwoStars",
        rank: undefined,
        abilityLevels: [20, 18],
      },
    ])
  })

  it("starts an unowned MoW, or a character the catalog has no rarity for, at Common", () => {
    const units = teamGoalUnits(
      { characterIds: ["unknownHero"], mowIds: ["orksBigTrakk"] },
      roster,
      lookups
    )
    expect(units.map((unit) => !unit.owned && unit.startProgression)).toEqual([
      "Common:None",
      "Common:None",
    ])
  })

  it("lists a unit once", () => {
    const units = teamGoalUnits(
      { characterIds: ["ultraCalgar", "ultraCalgar"], mowIds: [] },
      roster,
      lookups
    )
    expect(units).toHaveLength(1)
  })
})

describe("teamHasGoalUnits", () => {
  it("is false only for a team with no characters and no MoWs", () => {
    expect(teamHasGoalUnits({ characterIds: [], mowIds: [] })).toBe(false)
    expect(teamHasGoalUnits({ characterIds: [], mowIds: ["x"] })).toBe(true)
  })
})
