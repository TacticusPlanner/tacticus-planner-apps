import { describe, expect, it } from "vitest"

import { relatedUnits } from "./related-units"

const cato = { id: "a", faction: "Ultramarines", name: "Cato" }
const units = [
  cato,
  { id: "b", faction: "Ultramarines", name: "Bellator" },
  { id: "c", faction: "Orks", name: "Gulgortz" },
  { id: "d", faction: "Ultramarines", name: "Aesoth" },
]

describe("relatedUnits", () => {
  it("lists the unit's faction mates by name, without the unit itself", () => {
    const related = relatedUnits(units, cato, (unit) => unit.name)

    expect(related.map((entry) => entry.name)).toEqual(["Aesoth", "Bellator"])
  })

  it("caps the list", () => {
    const related = relatedUnits(units, cato, (unit) => unit.name, 1)

    expect(related.map((entry) => entry.unit.id)).toEqual(["d"])
  })
})
