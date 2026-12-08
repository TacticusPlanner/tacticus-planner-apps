import { describe, expect, it } from "vitest"

import { targetBar } from "./target-step.model"

describe("targetBar (LE audit 4, N7)", () => {
  const target = { step: "fiveStars", kind: "points", points: 16_000 } as const

  it("marks where the synced points are now on the bar", () => {
    expect(targetBar(target, 12_000, 16_000, 4000)).toEqual({
      synced: 75,
      upgraded: 100,
      now: 25,
    })
  })

  it("has no now mark before the first point", () => {
    expect(targetBar(target, 12_000, 16_000)?.now).toBeNull()
    expect(targetBar(target, 12_000, 16_000, 0)?.now).toBeNull()
  })
})
