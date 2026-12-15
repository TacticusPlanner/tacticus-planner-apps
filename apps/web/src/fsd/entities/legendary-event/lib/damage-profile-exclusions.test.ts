import { describe, expect, it } from "vitest"

import { unitDamageOrigins } from "./damage-profile-exclusions"

describe("unitDamageOrigins", () => {
  it("lists melee, ranged, active and passive damage with the attacks' hits", () => {
    expect(
      unitDamageOrigins({
        id: "ultraCalgar",
        meleeDamage: "Power",
        meleeHits: 3,
        rangedDamage: "Bolter",
        rangedHits: 2,
        activeAbilityDamage: ["Bolter", "Bolter", "Power"],
        passiveAbilityDamage: ["Physical"],
      })
    ).toEqual([
      { origin: "melee", types: ["Power"], hits: 3 },
      { origin: "ranged", types: ["Bolter"], hits: 2 },
      { origin: "active", types: ["Bolter", "Power"] },
      { origin: "passive", types: ["Physical"] },
    ])
  })

  it("leaves out sources with no damage, such as a melee-only unit's ranged attack", () => {
    expect(
      unitDamageOrigins({
        id: "orksWarboss",
        meleeDamage: "Power",
        meleeHits: 2,
        rangedDamage: null,
        rangedHits: null,
        activeAbilityDamage: [],
        passiveAbilityDamage: [],
      })
    ).toEqual([{ origin: "melee", types: ["Power"], hits: 2 }])
  })

  it("leaves out ability damage the unit only reacts to", () => {
    expect(
      unitDamageOrigins({
        id: "thousSekhetar",
        meleeDamage: "Power",
        meleeHits: 2,
        rangedDamage: "Bolter",
        rangedHits: 2,
        activeAbilityDamage: ["Bolter"],
        passiveAbilityDamage: ["Psychic"],
      }).map((entry) => entry.origin)
    ).toEqual(["melee", "ranged", "active"])
  })
})
