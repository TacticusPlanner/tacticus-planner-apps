import { describe, expect, it } from "vitest"

import { primeState } from "./prime-state"

describe("primeState", () => {
  it.each([
    [0, 800, "killed"],
    [800, 800, "notStarted"],
    [200, 800, "alive"],
  ] as const)("reads %i of %i HP as %s", (remaining, max, state) => {
    expect(primeState({ kind: "known", remaining, max })).toBe(state)
  })

  it("does not guess when the HP is unknown", () => {
    expect(primeState({ kind: "unavailable" })).toBe("unknown")
  })
})
