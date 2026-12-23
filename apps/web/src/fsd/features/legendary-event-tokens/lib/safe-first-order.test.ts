import { describe, expect, it } from "vitest"

import { safeFirstOrder } from "./safe-first-order"
import type { SafetyTier } from "./safe-first-order"
import type { PlannedToken } from "./token-plan"

/** A token on `laneId` battle `battle` (1-based) by `teamId`; it wins the battle unless `objectivesOnly`. */
function token(
  laneId: PlannedToken["laneId"],
  battle: number,
  teamId: string,
  points: number,
  { objectivesOnly = false, maybe = false } = {}
): PlannedToken {
  return {
    laneId,
    battleIndex: battle - 1,
    teamId,
    teamName: teamId,
    clearedIds: objectivesOnly ? [1] : [0, 1],
    points,
    runningPoints: 0,
    maybe,
    playableNow: battle === 1,
  }
}

const describeToken = (entry: PlannedToken) =>
  `${entry.teamId} ${entry.laneId} ${entry.battleIndex + 1}`

/** Tiers by team and battle: `likelyFrom[team]` is the first battle (1-based) past its safe depth. */
const tiers =
  (likelyFrom: Record<string, number>) =>
  (entry: PlannedToken): SafetyTier => {
    if (entry.maybe) return 2
    const from = likelyFrom[entry.teamId]
    return from !== undefined && entry.battleIndex + 1 >= from ? 1 : 0
  }

describe("safeFirstOrder", () => {
  it("plays a team's likely clears after the run's safe clears, in plan order within a tier", () => {
    // The points plan chains Strong down Alpha to battle 5; it is only safe through battle 3.
    const plan = [
      token("alpha", 1, "Strong", 100),
      token("alpha", 2, "Strong", 100),
      token("alpha", 3, "Strong", 100),
      token("alpha", 4, "Strong", 100),
      token("alpha", 5, "Strong", 100),
      token("gamma", 1, "Gamma", 90),
      token("alpha", 1, "Second", 75, { objectivesOnly: true }),
    ]
    const ordered = safeFirstOrder(
      plan,
      [{ start: 0, count: plan.length }],
      tiers({ Strong: 4 }),
      1000
    )
    expect(ordered.map(describeToken)).toEqual([
      "Strong alpha 1",
      "Strong alpha 2",
      "Strong alpha 3",
      "Gamma gamma 1",
      "Second alpha 1",
      "Strong alpha 4",
      "Strong alpha 5",
    ])
    // Every token keeps its points; running points are recounted in the new order.
    expect(ordered.map((entry) => entry.points)).toEqual([
      100, 100, 100, 90, 75, 100, 100,
    ])
    expect(ordered.map((entry) => entry.runningPoints)).toEqual([
      1100, 1200, 1300, 1390, 1465, 1565, 1665,
    ])
  })

  it("keeps a safe token behind the likely clear that opens its battle", () => {
    // Second's objectives on battle 4 need Strong's (likely) win there first.
    const plan = [
      token("alpha", 3, "Strong", 100),
      token("alpha", 4, "Strong", 100),
      token("alpha", 4, "Second", 75, { objectivesOnly: true }),
      token("beta", 1, "Beta", 60),
    ]
    const ordered = safeFirstOrder(
      plan,
      [{ start: 0, count: plan.length }],
      tiers({ Strong: 4 }),
      0
    )
    expect(ordered.map(describeToken)).toEqual([
      "Strong alpha 3",
      "Beta beta 1",
      "Strong alpha 4",
      "Second alpha 4",
    ])
  })

  it("puts Maybe clear tokens after likely clears", () => {
    const plan = [
      token("alpha", 1, "A", 100, { maybe: true }),
      token("beta", 6, "B", 90),
      token("gamma", 1, "C", 80),
    ]
    const ordered = safeFirstOrder(
      plan,
      [{ start: 0, count: plan.length }],
      tiers({ B: 6 }),
      0
    )
    expect(ordered.map(describeToken)).toEqual([
      "C gamma 1",
      "B beta 6",
      "A alpha 1",
    ])
  })

  it("re-sorts within each run only", () => {
    const plan = [
      token("alpha", 4, "Strong", 100),
      token("beta", 1, "Beta", 60),
      token("alpha", 5, "Strong", 100),
      token("gamma", 1, "Gamma", 50),
    ]
    const ordered = safeFirstOrder(
      plan,
      [
        { start: 0, count: 2 },
        { start: 2, count: 2 },
      ],
      tiers({ Strong: 4 }),
      0
    )
    expect(ordered.map(describeToken)).toEqual([
      "Beta beta 1",
      "Strong alpha 4",
      "Gamma gamma 1",
      "Strong alpha 5",
    ])
  })

  it("keeps each run's supply slots in order", () => {
    const plan = [
      { ...token("alpha", 4, "Strong", 100), slot: 0 },
      { ...token("beta", 1, "Beta", 60), slot: 1 },
      // Run 2 starts at slot 10: run 1 left the slots between unused.
      { ...token("alpha", 5, "Strong", 100), slot: 10 },
    ]
    const ordered = safeFirstOrder(
      plan,
      [
        { start: 0, count: 2 },
        { start: 2, count: 1 },
      ],
      tiers({ Strong: 4 }),
      0
    )
    expect(ordered.map((entry) => [entry.teamId, entry.slot])).toEqual([
      ["Beta", 0],
      ["Strong", 1],
      ["Strong", 10],
    ])
  })

  it("returns the plan itself when every token is already in safe-first order", () => {
    const plan = [token("alpha", 1, "A", 100), token("alpha", 2, "A", 100)]
    expect(safeFirstOrder(plan, [{ start: 0, count: 2 }], tiers({}), 0)).toBe(
      plan
    )
  })
})
