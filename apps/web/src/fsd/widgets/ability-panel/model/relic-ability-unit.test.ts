import { describe, expect, it } from "vitest"

import { relicAbilityUnit } from "./relic-ability-unit"

const characters = new Map([
  ["ultraTitus", { faction: "Ultramarines" }],
  ["ultraCalgar", { faction: "Ultramarines" }],
])

describe("relicAbilityUnit", () => {
  it("takes the preferred character when it can wear the relic, else the first in the catalog", () => {
    const relic = { allowedUnits: ["missing", "ultraTitus", "ultraCalgar"] }
    expect(relicAbilityUnit(relic as never, characters)).toEqual({
      id: "ultraTitus",
      faction: "Ultramarines",
    })
    expect(
      relicAbilityUnit(relic as never, characters, "ultraCalgar")?.id
    ).toBe("ultraCalgar")
    expect(
      relicAbilityUnit(relic as never, characters, "orksWarboss")?.id
    ).toBe("ultraTitus")
  })

  it("finds no one for a relic no catalog character can wear", () => {
    expect(
      relicAbilityUnit({ allowedUnits: ["missing"] } as never, characters)
    ).toBeUndefined()
  })
})
