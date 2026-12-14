import { describe, expect, it } from "vitest"

import { eventMissions } from "@/entities/legendary-event"
import type {
  LegendaryEventLane,
  LegendaryEventUnit,
} from "@/entities/legendary-event"
import {
  fixtureCharacter,
  legendaryEventCharacters,
} from "@/test/fixtures/legendary-event-characters"
import { lysanderEvent } from "@/test/fixtures/legendary-events"

import { missionSwapPath } from "./lineup-swaps"
import { required } from "@/shared/lib"
import type { SwapPathInput } from "./lineup-swaps"

const mission = (index: number) =>
  required(
    eventMissions(lysanderEvent, "regular").find(
      (entry) => entry.index === index
    ),
    `Lysander regular ${index}`
  )

// Lysander regular 5: "Use 20 abilities with Xenos".
const XENOS_ABILITIES = mission(5)

const unitsById = new Map<string, LegendaryEventUnit>(
  legendaryEventCharacters.map((unit) => [
    unit.id,
    unit as unknown as LegendaryEventUnit,
  ])
)

/** A lane with no unit filter and one objective: no Chaos units. */
const lane: SwapPathInput["lane"] = {
  allowedUnitsFilter: [],
  unitsRestrictions: [
    {
      index: 0,
      filter: { kind: "Alliance", target: "Chaos", exclude: true },
    },
  ] as unknown as LegendaryEventLane["unitsRestrictions"],
}

// Sure depth: 10 for a lineup of strong units, minus 2 per weak one.
const weak = new Set(["genesBiophagus", "genesKelermorph"])
const sureDepthOf = (memberIds: readonly string[]) =>
  10 - 2 * memberIds.filter((id) => weak.has(id)).length

const input = (candidateIds: readonly string[]): SwapPathInput => ({
  lane,
  unitsById,
  candidateIds,
  sureDepthOf,
})

const team = (memberIds: string[], objectiveIndexes: number[] = []) => ({
  memberIds,
  objectiveIndexes,
})

describe("missionSwapPath", () => {
  it("swaps Xenos in for the other members one at a time, strongest lineup first", () => {
    expect(fixtureCharacter("genesMagus").alliance).toBe("Xenos")
    const path = missionSwapPath(
      input(["genesBiophagus", "genesMagus", "astarCyrus"]),
      team([
        "eldarAutarch",
        "eldarFarseer",
        "ultraCalgar",
        "ultraTitus",
        "eldarRanger",
      ]),
      XENOS_ABILITIES
    )

    expect(path.map((step) => step.swaps.at(-1))).toEqual([
      { out: "ultraCalgar", in: "genesMagus" },
      { out: "ultraTitus", in: "genesBiophagus" },
    ])
    expect(path.map((step) => step.sureDepth)).toEqual([10, 8])
    expect(path[1]?.memberIds).toEqual([
      "eldarAutarch",
      "eldarFarseer",
      "genesMagus",
      "genesBiophagus",
      "eldarRanger",
    ])
  })

  it("only swaps in units that meet every objective the team plays", () => {
    // The team plays objective 0 (no Chaos), so a Chaos unit is never swapped in.
    const path = missionSwapPath(
      input(["blackAbaddon"]),
      team(["eldarAutarch", "ultraCalgar", "ultraTitus"], [0]),
      // Lysander regular 4: "Use 15 abilities with Chaos".
      mission(4)
    )

    expect(path).toEqual([])
  })

  it("needs no swap when every member already counts", () => {
    expect(
      missionSwapPath(
        input(["genesMagus"]),
        team(["eldarAutarch", "eldarFarseer", "eldarRanger"]),
        XENOS_ABILITIES
      )
    ).toEqual([])
  })

  it("leaves battle missions alone", () => {
    // Lysander regular 1 defeats a faction: who plays doesn't change it.
    expect(
      missionSwapPath(
        input(["genesMagus"]),
        team(["ultraCalgar", "ultraTitus", "astarCyrus"]),
        mission(1)
      )
    ).toEqual([])
  })
})
