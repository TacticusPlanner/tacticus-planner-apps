import { describe, expect, it } from "vitest"

import {
  UTHAR_ALPHA_POWERS,
  WORKED_CONFIG,
  WORKED_TEAM,
  rosterOf,
} from "./clear-estimate.fixtures"
import type { ClearEstimateConfig } from "./clear-estimate"
import { strongestTeam } from "./strongest-team"

// Six units, the five of the worked example and a sixth with the same game data as Certus.
const SIXTH = "ultraInceptorSgt"
const ids = [...WORKED_TEAM, SIXTH]
const candidates = ids.map((id) => ({ id }))
const characters = WORKED_CONFIG.unitPower!.characters
const context = {
  ...WORKED_CONFIG.unitPower!,
  characters: new Map([
    ...characters,
    [SIXTH, characters.get("ultraEliminatorSgt")!] as const,
  ]),
}
const configWith = (factor: number): ClearEstimateConfig => ({
  ...WORKED_CONFIG,
  unitPower: context,
  coverageFactors: [{ unitIds: new Set(WORKED_TEAM), factor }],
})
const pick = (factor: number, roster = rosterOf(ids)) => {
  const { members, estimate } = strongestTeam(
    candidates,
    UTHAR_ALPHA_POWERS,
    roster,
    configWith(factor)
  )
  return { members: members.map(({ id }) => id), depth: estimate!.depth }
}

describe("strongestTeam", () => {
  it("takes the first five where no factor lowers them", () => {
    expect(pick(1)).toEqual({ members: [...WORKED_TEAM], depth: 6 })
  })

  it("swaps the last one for a unit outside a hard objective when that goes deeper", () => {
    expect(pick(0.3)).toEqual({
      members: [...WORKED_TEAM.slice(0, 4), SIXTH],
      depth: 6,
    })
  })

  it("keeps the five where the swap would cost more than the factor", () => {
    const weak = { ...rosterOf([SIXTH]).get(SIXTH)!, rank: "Stone1" as const }
    const roster = new Map([...rosterOf(WORKED_TEAM), [SIXTH, weak] as const])
    expect(pick(0.99, roster).members).toEqual([...WORKED_TEAM])
  })

  it("never swaps in a unit the player does not own", () => {
    expect(pick(0.3, rosterOf(WORKED_TEAM)).members).toEqual([...WORKED_TEAM])
  })
})
