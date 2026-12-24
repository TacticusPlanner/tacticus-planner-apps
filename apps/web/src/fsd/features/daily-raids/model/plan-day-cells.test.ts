import { describe, expect, it } from "vitest"
import { battleIdSchema } from "@workspace/game-domain"

import type { DailyRaidGoalViewModel } from "./daily-raids.domain"
import type { RaidDaySchedule } from "@/entities/goal-farming"
import { buildPlanDayCells, buildPlanUnitRanges } from "./plan-day-cells"

const b1 = battleIdSchema.parse("B1")
const b2 = battleIdSchema.parse("B2")

const goal = (
  goalId: string,
  priority: number,
  unitId: string
): DailyRaidGoalViewModel => ({
  goalId,
  priority,
  unitId: unitId as never,
  unitType: "Character",
  unitLabel: unitId,
  targetLabel: "",
  goalKind: "Unlock",
})

const goalsById = new Map([
  ["calgar", goal("calgar", 1, "calgar")],
  ["calgar2", goal("calgar2", 2, "calgar")],
  ["tigurius", goal("tigurius", 3, "tigurius")],
])

const entry = (goalId: string, resourceId: string, battleId = b1) => ({
  goalId,
  resourceId: resourceId as never,
  battleId,
  raidsPerformed: 2,
  itemsFarmed: 2,
  energySpent: 12,
  dailyAttempts: 10,
  remainingBefore: 2,
})

const schedule = (
  day: number,
  entries: RaidDaySchedule["entries"],
  shopEntries: RaidDaySchedule["shopEntries"] = [],
  onslaughtEntries: RaidDaySchedule["onslaughtEntries"] = []
): RaidDaySchedule => ({
  day,
  entries,
  shopEntries,
  onslaughtEntries,
  attemptsUsedByBattle: new Map(),
  energyTotal: 0,
  raidsTotal: 0,
})

const progress = (rows: [string, number, number][]) =>
  new Map(rows.map(([key, owned, target]) => [key, { owned, target }] as const))

// A war-shop offer of 5 shards per purchase at 900 coins — Calgar and Tigurius's shop-only goals.
const warOffer = {
  offerId: "war:shards_calgar",
  shopId: "war",
  rewardType: "shards_calgar",
  rewardQty: 5,
  cost: { currency: "guildWarCurrency", amount: 900 },
} as never

const source = (
  attemptsLeft: [typeof b1, number][] = [],
  byDay: [number, [string, number, number][]][] = []
) => ({
  goalsById,
  shopOffersById: new Map([["war:shards_calgar", warOffer]]),
  resourceProgressByDay: new Map(
    byDay.map(([day, rows]) => [day, progress(rows)] as const)
  ),
  attemptsLeftByBattle: new Map(attemptsLeft),
  goalIdsByResource: new Map<string, readonly string[]>(),
})

describe("buildPlanDayCells", () => {
  it("merges a shared material across goals with summed progress", () => {
    const cells = buildPlanDayCells(
      schedule(2, [entry("tigurius", "seal", b2), entry("calgar", "seal", b1)]),
      source(
        [],
        [
          [
            2,
            [
              ["calgar:seal", 1, 1],
              ["tigurius:seal", 0, 1],
            ],
          ],
        ]
      )
    )

    expect(cells.actionable).toHaveLength(1)
    const [cell] = cells.actionable
    expect(cell).toMatchObject({ owned: 1, target: 2 })
    expect(cell!.units.map((unit) => unit.unitId)).toEqual([
      "calgar",
      "tigurius",
    ])
    expect(cell!.nodes).toEqual([
      { battleId: b2, raidsPerformed: 2 },
      { battleId: b1, raidsPerformed: 2 },
    ])
  })

  it("counts a combined project's goals together, in the project's place", () => {
    const pool = {
      poolId: "p1",
      project: { name: "Event", color: null },
      priority: 1,
      resourceTotals: new Map(),
      progressByDay: new Map([
        [
          2,
          new Map([
            ["seal", { owned: 3, target: 9, goalIds: ["calgar", "tigurius"] }],
          ]),
        ],
      ]),
      urgencyByResource: new Map(),
    }
    const cells = buildPlanDayCells(
      schedule(2, [entry("calgar2", "other"), entry("tigurius", "seal")]),
      {
        ...source(
          [],
          [
            [
              2,
              [
                ["tigurius:seal", 1, 4],
                ["calgar2:other", 0, 2],
              ],
            ],
          ]
        ),
        poolsByGoalId: new Map([
          ["calgar", pool],
          ["tigurius", pool],
        ]),
      }
    )

    // The block stands at its highest-priority goal, ahead of the goal with priority 2.
    expect(
      cells.actionable.map(({ resourceId, owned, target }) => [
        resourceId,
        owned,
        target,
      ])
    ).toEqual([
      ["seal", 3, 9],
      ["other", 0, 2],
    ])
    expect(cells.actionable[0]!.units.map(({ unitId }) => unitId)).toEqual([
      "calgar",
      "tigurius",
    ])
  })

  it("counts every goal and keeps the pooled order with Combine goals", () => {
    const cells = buildPlanDayCells(
      schedule(2, [entry("tigurius", "slow"), entry("calgar", "quick")]),
      {
        ...source([], [[2, [["tigurius:slow", 0, 8]]]]),
        goalIdsByResource: new Map([["slow", ["calgar", "tigurius"]]]),
        combinedProgressByDay: new Map([
          [
            2,
            new Map([
              ["slow", { owned: 8, target: 32, goalIds: ["tigurius"] }],
              ["quick", { owned: 1, target: 2, goalIds: ["calgar"] }],
            ]),
          ],
        ]),
      }
    )

    expect(
      cells.actionable.map(({ resourceId, owned, target }) => [
        resourceId,
        owned,
        target,
      ])
    ).toEqual([
      ["slow", 8, 32],
      ["quick", 1, 2],
    ])
    const [slow] = cells.actionable
    // The portrait is the unit still short of it; the details name everyone the total counts.
    expect(slow!.units.map((unit) => unit.unitId)).toEqual(["tigurius"])
    expect(slow!.countedUnits?.map((unit) => unit.unitId)).toEqual([
      "calgar",
      "tigurius",
    ])
  })

  it("counts a unit with two goals once and orders cells by priority", () => {
    const cells = buildPlanDayCells(
      schedule(2, [
        entry("tigurius", "late"),
        entry("calgar2", "shared"),
        entry("calgar", "shared"),
      ]),
      source(
        [],
        [
          [
            2,
            [
              ["tigurius:late", 0, 5],
              ["calgar:shared", 0, 3],
              ["calgar2:shared", 0, 4],
            ],
          ],
        ]
      )
    )

    expect(cells.actionable.map((cell) => cell.resourceId)).toEqual([
      "shared",
      "late",
    ])
    expect(cells.actionable[0]!.units).toHaveLength(1)
    expect(cells.actionable[0]).toMatchObject({ owned: 0, target: 7 })
    expect(cells.units.map((unit) => unit.unitId)).toEqual([
      "calgar",
      "tigurius",
    ])
  })

  describe("Raided rule", () => {
    const day1 = schedule(1, [
      entry("calgar", "a", b1),
      entry("calgar", "b", b1),
      entry("calgar", "b", b2),
    ])
    const open = [
      ["calgar:a", 0, 1],
      ["calgar:b", 0, 1],
    ] as [string, number, number][]

    it("moves a Day 1 cell whose every node is exhausted", () => {
      const cells = buildPlanDayCells(
        day1,
        source(
          [
            [b1, 0],
            [b2, 0],
          ],
          [[1, open]]
        )
      )
      expect(cells.raided.map((cell) => cell.resourceId)).toEqual(["a", "b"])
      expect(cells.actionable).toEqual([])
      expect(cells.units).toEqual([])
    })

    it("keeps a partially exhausted or unknown-attempts cell actionable", () => {
      const cells = buildPlanDayCells(
        day1,
        source([[b1, 0]], [[1, open]]) // b2 unknown
      )
      expect(cells.raided.map((cell) => cell.resourceId)).toEqual(["a"])
      expect(cells.actionable.map((cell) => cell.resourceId)).toEqual(["b"])
    })

    it("moves a future-day cell whose need is already met", () => {
      const cells = buildPlanDayCells(
        schedule(4, [entry("calgar", "a")]),
        source([], [[4, [["calgar:a", 12, 12]]]])
      )
      expect(cells.raided).toHaveLength(1)
      expect(cells.actionable).toEqual([])
    })

    it("ignores real attempts on future days", () => {
      const cells = buildPlanDayCells(
        schedule(2, [entry("calgar", "a")]),
        source([[b1, 0]], [[2, [["calgar:a", 0, 1]]]])
      )
      expect(cells.actionable).toHaveLength(1)
    })
  })
})

describe("buildPlanUnitRanges", () => {
  it("reports first/last actionable day per unit beyond the first three days", () => {
    const s = source(
      [],
      [
        [1, [["calgar:a", 0, 1]]],
        [9, [["tigurius:a", 0, 1]]],
        [2, [["tigurius:a", 0, 1]]],
      ]
    )
    const days = [
      buildPlanDayCells(schedule(1, [entry("calgar", "a")]), s),
      buildPlanDayCells(schedule(2, [entry("tigurius", "a")]), s),
      buildPlanDayCells(schedule(9, [entry("tigurius", "a")]), s),
    ]

    expect(
      buildPlanUnitRanges(days).map(({ unit, firstDay, lastDay }) => [
        unit.unitId,
        firstDay,
        lastDay,
      ])
    ).toEqual([
      ["calgar", 1, 1],
      ["tigurius", 2, 9],
    ])
  })

  it("is empty when no cell is actionable", () => {
    expect(
      buildPlanUnitRanges([buildPlanDayCells(schedule(1, []), source())])
    ).toEqual([])
  })
})

describe("buildPlanDayCells shop purchases", () => {
  const shopEntry = (goalId: string, expectedAmount: number) => ({
    goalId,
    offerId: "war:shards_calgar",
    expectedAmount,
  })

  it("resolves entries to expected purchases and currency, merged across a unit's goals", () => {
    const cells = buildPlanDayCells(
      schedule(3, [], [shopEntry("calgar", 10), shopEntry("calgar2", 5)]),
      source()
    )

    expect(cells.actionable).toEqual([])
    expect(cells.shops).toHaveLength(1)
    expect(cells.shops[0]).toMatchObject({
      offerId: "war:shards_calgar",
      shopId: "war",
      currency: "guildWarCurrency",
      purchases: 3,
      amount: 15,
      spend: 2700,
    })
    expect(cells.shops[0]!.unit.goalId).toBe("calgar")
  })

  it("prices Mythic-material purchases per unit (add-mythic-material-shop-sources)", () => {
    const venerable = (shopId: string, currency: string, amount: number) =>
      ({
        offerId: `${shopId}:upgHpM004`,
        shopId,
        rewardType: "upgHpM004",
        rewardQty: 1,
        cost: { currency, amount },
      }) as never
    const mythicSource = {
      ...source(),
      goalsById: new Map([
        ["ragnar", goal("ragnar", 1, "spaceRagnar")],
        ["dreadnought", goal("dreadnought", 2, "ultraDreadnought")],
      ]),
      shopOffersById: new Map([
        ["crusade:upgHpM004", venerable("crusade", "crusadeCurrency", 430)],
        ["guild:upgHpM004", venerable("guild", "guildCredits", 900)],
      ]),
    }
    const shopEntry = (
      goalId: string,
      offerId: string,
      expectedAmount: number
    ) => ({
      goalId,
      offerId,
      expectedAmount,
    })

    // Day 2 (Tue) of the spec's Ragnar worked example.
    const tuesday = buildPlanDayCells(
      schedule(
        2,
        [],
        [
          shopEntry("ragnar", "crusade:upgHpM004", 3),
          shopEntry("ragnar", "guild:upgHpM004", 2),
        ]
      ),
      mythicSource
    )
    expect(tuesday.shops).toEqual([
      expect.objectContaining({
        offerId: "crusade:upgHpM004",
        rewardType: "upgHpM004",
        purchases: 3,
        amount: 3,
        spend: 1290,
      }),
      expect.objectContaining({
        offerId: "guild:upgHpM004",
        purchases: 2,
        amount: 2,
        spend: 1800,
      }),
    ])

    // Day 6 (Sat): the Guild offer's 0.5 expected capacity split across two units.
    const saturday = buildPlanDayCells(
      schedule(
        6,
        [],
        [
          shopEntry("ragnar", "guild:upgHpM004", 0.25),
          shopEntry("dreadnought", "guild:upgHpM004", 0.25),
        ]
      ),
      mythicSource
    )
    expect(
      saturday.shops.map((purchase) => [purchase.unit.unitId, purchase.amount])
    ).toEqual([
      ["spaceRagnar", 0.25],
      ["ultraDreadnought", 0.25],
    ])
  })

  it("adds a shop-only unit to the day's units and the filter ranges, once when it also raids", () => {
    const withProgress = source(
      [],
      [
        [1, [["tigurius:seal", 0, 1]]],
        [3, [["calgar:seal", 0, 1]]],
      ]
    )
    const days = [
      buildPlanDayCells(
        schedule(1, [entry("tigurius", "seal")], [shopEntry("calgar", 5)]),
        withProgress
      ),
      buildPlanDayCells(schedule(2, [], [shopEntry("calgar", 5)]), source()),
      buildPlanDayCells(
        schedule(3, [entry("calgar", "seal")], [shopEntry("calgar2", 5)]),
        withProgress
      ),
    ]

    expect(days[0]!.units.map((unit) => unit.unitId)).toEqual([
      "calgar",
      "tigurius",
    ])
    expect(days[2]!.units.map((unit) => unit.unitId)).toEqual(["calgar"])
    expect(
      buildPlanUnitRanges(days).map(({ unit, firstDay, lastDay }) => [
        unit.unitId,
        firstDay,
        lastDay,
      ])
    ).toEqual([
      ["calgar", 1, 3],
      ["tigurius", 1, 1],
    ])
  })

  it("ignores entries whose offer or goal is unknown", () => {
    const cells = buildPlanDayCells(
      schedule(
        1,
        [],
        [
          { goalId: "calgar", offerId: "gone", expectedAmount: 5 },
          {
            goalId: "missing",
            offerId: "war:shards_calgar",
            expectedAmount: 5,
          },
        ]
      ),
      source()
    )

    expect(cells.shops).toEqual([])
    expect(cells.units).toEqual([])
  })
})

describe("buildPlanDayCells onslaught runs", () => {
  const run = (goalId: string, runs: number, expectedShards: number) => ({
    goalId,
    runs,
    expectedShards,
  })

  it("merges a unit's goals, orders by priority and joins the units and filter ranges", () => {
    const days = [
      buildPlanDayCells(
        schedule(
          1,
          [],
          [],
          [run("tigurius", 1.5, 6), run("calgar2", 1, 4), run("calgar", 0.5, 2)]
        ),
        source()
      ),
      buildPlanDayCells(
        schedule(2, [], [], [run("tigurius", 1.5, 6)]),
        source()
      ),
    ]

    expect(
      days[0]!.onslaught.map((entry) => [
        entry.unit.unitId,
        entry.runs,
        entry.shards,
      ])
    ).toEqual([
      ["calgar", 1.5, 6],
      ["tigurius", 1.5, 6],
    ])
    expect(days[0]!.units.map((unit) => unit.unitId)).toEqual([
      "calgar",
      "tigurius",
    ])
    expect(
      buildPlanUnitRanges(days).map(({ unit, firstDay, lastDay }) => [
        unit.unitId,
        firstDay,
        lastDay,
      ])
    ).toEqual([
      ["calgar", 1, 1],
      ["tigurius", 1, 2],
    ])
  })

  it("ignores runs for an unknown goal and leaves days without runs empty", () => {
    const cells = buildPlanDayCells(
      schedule(1, [], [], [run("missing", 1, 4)]),
      source()
    )

    expect(cells.onslaught).toEqual([])
    expect(buildPlanDayCells(schedule(1, []), source()).onslaught).toEqual([])
  })
})
