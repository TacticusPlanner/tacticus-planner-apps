import { describe, expect, it } from "vitest"
import type { Progression, UnitId } from "@workspace/game-domain"

import { heroGoalPrefill, heroStanding } from "./hre-hero-goal"

const heroId = "adeptReszan" as UnitId
const next: Progression = "Epic:RedThreeStars"
const step = (id: "epic-red-2" | "epic-red-3") => ({
  id,
  shards: 100,
})

describe("heroStanding", () => {
  const payoff = {
    reached: step("epic-red-2"),
    next: { step: step("epic-red-3"), shards: 10 },
  }

  it("follows the synced roster over the payoff", () => {
    const owned = (progressionIndex: Progression) => [
      { unitId: heroId, progressionIndex },
    ]
    expect(
      heroStanding(heroId, owned("Legendary:RedThreeStars"), payoff)
    ).toEqual({ unlocked: true, next: "Legendary:RedFourStars" })
    expect(heroStanding(heroId, owned("Mythic:MythicWings"), payoff)).toEqual({
      unlocked: true,
      next: null,
    })
    expect(heroStanding(heroId, [], payoff).unlocked).toBe(false)
  })

  it("follows the payoff without a synced roster", () => {
    expect(heroStanding(heroId, null, payoff)).toEqual({ unlocked: true, next })
    expect(
      heroStanding(heroId, null, { reached: null, next: null }).unlocked
    ).toBe(false)
  })
})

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
