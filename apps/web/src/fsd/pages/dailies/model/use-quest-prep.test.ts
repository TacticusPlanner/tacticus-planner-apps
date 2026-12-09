import { describe, expect, it } from "vitest"

import type { GoalDetail } from "@/entities/goal"

import { existingRankGoal, prepDeadline } from "./use-quest-prep"

const run = (status: "live" | "next" | "later" | "past") => ({
  startUtc: "2026-12-16T08:00:00Z",
  endUtc: "2026-12-19T08:00:00Z",
  status,
})

describe("prepDeadline", () => {
  it("is the quest's start before it runs, its end while it runs, and none after", () => {
    expect(prepDeadline(run("next"))).toEqual({
      date: "2026-12-16",
      kind: "start",
    })
    expect(prepDeadline(run("later"))).toEqual({
      date: "2026-12-16",
      kind: "start",
    })
    expect(prepDeadline(run("live"))).toEqual({
      date: "2026-12-19",
      kind: "end",
    })
    expect(prepDeadline(run("past"))).toBeNull()
    expect(prepDeadline(undefined)).toBeNull()
  })
})

describe("existingRankGoal", () => {
  const goal = (entityId: string, goalType: string, end: number) =>
    ({
      goalId: `${entityId}-${goalType}-${end}`,
      entityId,
      goalType,
      config: { rank: { end } },
    }) as unknown as GoalDetail

  it("finds the unit's Rank goal that reaches the rank-up's rank", () => {
    const goals = [
      goal("ultraCalgar", "Ascension", 99),
      goal("ultraCalgar", "Rank", 13),
      goal("bloodDante", "Rank", 20),
    ]
    // Rank ends are ladder indexes: Gold2 is 13, Diamond3 is 17 (Stone1 = 0).
    expect(
      existingRankGoal(goals, { unitId: "ultraCalgar", rank: "Diamond3" })
    ).toBeNull()
    expect(
      existingRankGoal(goals, { unitId: "ultraCalgar", rank: "Gold2" })
    ).toBe("ultraCalgar-Rank-13")
    expect(
      existingRankGoal(goals, { unitId: "bloodDante", rank: "Diamond3" })
    ).toBe("bloodDante-Rank-20")
  })
})
