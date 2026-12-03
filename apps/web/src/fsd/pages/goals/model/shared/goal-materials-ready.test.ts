import { describe, expect, it } from "vitest"

import { goalMaterialsReady } from "./goal-materials-ready"

const rank = (ratio: number) =>
  ({
    kind: "Rank",
    current: "Stone1",
    target: "Iron1",
    targetSlots: 0,
    ratio,
    reachableRatio: null,
    reachableRank: null,
    reachableAppliedSlots: null,
    reachableRankLimitedBy: null,
  }) as const

describe("goalMaterialsReady", () => {
  it("is ready from the plan when potential reaches 100% before actual does", () => {
    expect(goalMaterialsReady(rank(0.33), 1)).toBe("plan")
  })

  it("is not ready while potential is short of 100%", () => {
    expect(goalMaterialsReady(rank(0.33), 0.99)).toBeNull()
  })

  it("is not ready without a potential (a Paused goal)", () => {
    expect(goalMaterialsReady(rank(0.33), undefined)).toBeNull()
  })

  it("is not ready once the goal itself is complete", () => {
    expect(goalMaterialsReady(rank(1), 1)).toBeNull()
  })

  it("covers Ability and Ascension goals too", () => {
    expect(
      goalMaterialsReady(
        {
          kind: "Ability",
          currentActive: 1,
          targetActive: 10,
          currentPassive: 1,
          targetPassive: 1,
          ratio: 0,
        },
        1
      )
    ).toBe("plan")
    expect(
      goalMaterialsReady(
        {
          kind: "Ascension",
          current: "Common0" as never,
          target: "Uncommon2" as never,
          ratio: 0.5,
        },
        1
      )
    ).toBe("plan")
  })

  it("is ready for an Unlock goal with enough shards, from its own ratio", () => {
    expect(
      goalMaterialsReady(
        { kind: "Unlock", owned: 400, required: 400, ratio: 1 },
        undefined
      )
    ).toBe("unlock")
    expect(
      goalMaterialsReady(
        { kind: "Unlock", owned: 399, required: 400, ratio: 0.9975 },
        undefined
      )
    ).toBeNull()
    expect(
      goalMaterialsReady(
        { kind: "Unlock", owned: 0, required: 0, ratio: null },
        undefined
      )
    ).toBeNull()
  })

  it("never marks a level requirement, which needs XP rather than materials", () => {
    expect(
      goalMaterialsReady(
        {
          kind: "LevelRequirement",
          current: 40,
          target: 45,
          ratio: 0.5,
          reachableRatio: null,
          reachableLevel: null,
          remainingXp: 1000,
        },
        1
      )
    ).toBeNull()
  })
})
