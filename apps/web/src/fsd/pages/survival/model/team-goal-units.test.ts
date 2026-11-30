import { describe, expect, it } from "vitest"

import { orderByGoals } from "./team-goal-units"

describe("orderByGoals", () => {
  it("keeps the featured hero first, then units with goals, then the rest, in team order", () => {
    const units = [
      { id: "actus", featured: true },
      { id: "calgar", featured: false },
      { id: "tanGida", featured: false },
      { id: "isabella", featured: false },
      { id: "vindicta", featured: false },
    ]
    const withGoals = new Set(["isabella", "tanGida"])
    expect(
      orderByGoals(units, (unit) => withGoals.has(unit.id)).map(
        (unit) => unit.id
      )
    ).toEqual(["actus", "tanGida", "isabella", "calgar", "vindicta"])
  })
})
