import { describe, expect, it } from "vitest"

import { enemyKey } from "./damage-view"

describe("enemyKey", () => {
  it("keys an enemy by its position, so two primes with the same unit stay apart", () => {
    const left = {
      unitSetId: "menhir",
      difficulty: "Mythic" as const,
      set: 1,
      encounterIndex: 1,
    }
    const right = { ...left, encounterIndex: 2 }

    expect(enemyKey(left)).toBe("Mythic:1:1")
    expect(enemyKey(right)).not.toBe(enemyKey(left))
  })
})
