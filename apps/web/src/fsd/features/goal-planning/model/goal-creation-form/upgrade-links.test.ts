import { describe, expect, it } from "vitest"

import type { GoalDetail } from "@/entities/goal"

import { defaultUpgradeLinks, upgradeLinkReach } from "./upgrade-links"

const rankGoal = (
  goalId: string,
  start: number,
  end: number,
  pointFive = false,
  endAppliedUpgrades = 0
) =>
  ({
    goalId,
    goalType: "Rank",
    entityType: "Character",
    entityId: "baldr",
    status: "Active",
    config: {
      rank: {
        start,
        startPointFive: false,
        startAppliedUpgrades: 0,
        end,
        endPointFive: pointFive,
        endAppliedUpgrades,
      },
      ability: null,
    },
  }) as GoalDetail

describe("defaultUpgradeLinks", () => {
  const goals = [rankGoal("to-g2", 8, 11), rankGoal("to-d1", 11, 13)]

  it("links the Rank goals whose span overlaps the range", () => {
    expect(
      defaultUpgradeLinks(goals, { rankRange: { start: 11, end: 13 } })
    ).toEqual(["to-d1"])
  })

  it("reaches one rank further for a .5 target", () => {
    expect(
      defaultUpgradeLinks([rankGoal("to-g2.5", 8, 11, true)], {
        rankRange: { start: 11, end: 13 },
      })
    ).toEqual(["to-g2.5"])
  })

  it("links nothing without a range", () => {
    expect(defaultUpgradeLinks(goals, {})).toEqual([])
  })
})

describe("upgradeLinkReach", () => {
  // Gold3 (14) -> Diamond1 (15) (3/6), as in the report (REQ-293).
  const partial = rankGoal("to-d1-3", 14, 15, false, 3)
  const upgrade = {
    goalType: "Upgrade",
    entityType: "Character",
    entityId: "baldr",
  } as const

  it("reaches a selected Rank goal's partial end past the range's end", () => {
    expect(upgradeLinkReach(upgrade, [partial], ["to-d1-3"], 15)).toEqual({
      candidates: [partial],
      targets: [partial.config.rank],
      reachesTo: partial.config.rank,
    })
  })

  it("ignores goals that are not selected", () => {
    expect(upgradeLinkReach(upgrade, [partial], [], 15)).toEqual({
      candidates: [partial],
      targets: [],
      reachesTo: null,
    })
  })

  it("offers no candidates to another goal type", () => {
    expect(
      upgradeLinkReach({ ...upgrade, goalType: "Rank" }, [partial], [], 15)
        .candidates
    ).toEqual([])
  })

  it("reaches nothing without a rank range", () => {
    expect(
      upgradeLinkReach(upgrade, [partial], ["to-d1-3"], null).reachesTo
    ).toBe(null)
  })
})
