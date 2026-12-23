import { describe, expect, it } from "vitest"

import { legendaryEventCharacters } from "@/test/fixtures/legendary-event-characters"
import { lysanderEvent, utharEvent } from "@/test/fixtures/legendary-events"
import { unitPowerContextFixture } from "@/test/fixtures/unit-power"

import type { LegendaryEventRosterUnit } from "../model/types"
import { clearEstimateConfig, teamClearEstimate } from "./clear-estimate"
import { laneEstimateConfig, teamCoverageFactor } from "./objective-factors"
import { objectivesSatisfied } from "./objective-match"

const context = unitPowerContextFixture()
const calgar = context.characters.get("ultraCalgar")!
const lane = lysanderEvent.beta
const psykers = legendaryEventCharacters
  .filter((unit) => objectivesSatisfied(unit, lane).includes(3))
  .map((unit) => unit.id as string)
  .slice(0, 5)
const other = legendaryEventCharacters.find(
  (unit) =>
    lane.availableUnitIds.includes(unit.id) &&
    !objectivesSatisfied(unit, lane).includes(3)
)!.id as string

// Every unit at the same power: they all read Calgar's game data at one progression.
const units = [...psykers, other]
const base = clearEstimateConfig(null, {
  ...context,
  characters: new Map([
    ...context.characters,
    ...units.map((id) => [id, calgar] as const),
  ]),
})
const roster = new Map(
  units.map((unitId) => [
    unitId,
    {
      unitId,
      rank: "Gold1",
      progressionIndex: "Epic:RedOneStar",
      appliedUpgradeSlots: [0, 1, 2],
      abilities: [
        { abilityId: "a", level: 20 },
        { abilityId: "p", level: 15 },
      ],
    } as unknown as LegendaryEventRosterUnit,
  ])
)
const POWERS = [10_000, 40_000, 70_000, 100_000, 130_000, 200_000]
const laneConfig = laneEstimateConfig(
  base,
  lysanderEvent.id,
  "beta",
  lane,
  legendaryEventCharacters
)
const estimate = (members: readonly string[], config = laneConfig) =>
  teamClearEstimate(members, POWERS, roster, config)!

describe("objective factors", () => {
  it("lowers a team that covers Lysander Beta's Psyker objective to 0.55 of its power", () => {
    expect(psykers).toHaveLength(5)
    const plain = estimate(psykers, base)
    const lowered = estimate(psykers)
    expect(lowered.balanceFactor).toBeCloseTo(plain.balanceFactor * 0.55, 9)
    expect(lowered.depth).toBeLessThan(plain.depth)
    // The power shown (and logged) stays the team's own.
    expect(lowered.power).toBe(plain.power)
  })

  it("leaves a team with one other unit alone", () => {
    const mixed = [...psykers.slice(0, 4), other]
    expect(estimate(mixed)).toEqual(estimate(mixed, base))
  })

  it("still lowers a team whose only other member is locked", () => {
    const owned = new Map([...roster].filter(([unitId]) => unitId !== other))
    const members = [...psykers.slice(0, 4), other]
    const plain = teamClearEstimate(members, POWERS, owned, base)!
    const lowered = teamClearEstimate(members, POWERS, owned, laneConfig)!
    expect(lowered.balanceFactor).toBeCloseTo(plain.balanceFactor * 0.55, 9)
  })

  it("has none on the event's other lanes or on other events", () => {
    expect(
      laneEstimateConfig(
        base,
        lysanderEvent.id,
        "alpha",
        lysanderEvent.alpha,
        legendaryEventCharacters
      )
    ).toBe(base)
    expect(
      laneEstimateConfig(
        base,
        utharEvent.id,
        "beta",
        utharEvent.beta,
        legendaryEventCharacters
      )
    ).toBe(base)
  })

  it("multiplies every factor the whole team shares", () => {
    const factors = [
      { unitIds: new Set(["a", "b"]), factor: 0.5 },
      { unitIds: new Set(["a", "b", "c"]), factor: 0.8 },
    ]
    expect(teamCoverageFactor(["a", "b"], factors)).toBeCloseTo(0.4, 9)
    expect(teamCoverageFactor(["a", "c"], factors)).toBe(0.8)
    expect(teamCoverageFactor(["a", "d"], factors)).toBe(1)
    expect(teamCoverageFactor(["a"], undefined)).toBe(1)
  })
})
