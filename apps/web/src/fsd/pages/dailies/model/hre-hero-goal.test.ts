import { describe, expect, it } from "vitest"
import type { Progression, UnitId } from "@workspace/game-domain"

import { heroGoalPrefill } from "./hre-hero-goal"

const heroId = "adeptReszan" as UnitId
const next = "epic-red-3" as unknown as Progression

describe("heroGoalPrefill", () => {
  it("unlocks a hero the event left locked", () => {
    expect(heroGoalPrefill(heroId, { unlocked: false, next })).toEqual({
      entityType: "Character",
      entityId: heroId,
      goalType: "Unlock",
    })
  })

  it("ascends an unlocked hero to the next tier, when there is one", () => {
    expect(heroGoalPrefill(heroId, { unlocked: true, next })).toMatchObject({
      goalType: "Ascension",
      requiredProgression: next,
    })
    expect(
      heroGoalPrefill(heroId, { unlocked: true, next: null })
    ).not.toHaveProperty("goalType")
  })
})
