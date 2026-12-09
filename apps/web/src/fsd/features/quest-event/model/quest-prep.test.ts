import { rankIndex } from "@workspace/game-domain"
import type { Rank, Rarity } from "@workspace/game-domain"
import { describe, expect, it } from "vitest"

import type { QuestBattle } from "./quest-battles"
import type { QuestBattleEstimate } from "./quest-estimates"
import type { QuestBattlePlan, QuestPlanner } from "./quest-plan"
import { clearPoints, questRankUps } from "./quest-prep"
import type { QuestTeam } from "./quest-team"

const battle = (number: number, tier: Rarity) =>
  ({ number, tier, objectives: [] }) as unknown as QuestBattle

const estimate = (clears: boolean, points = 1000): QuestBattleEstimate => ({
  kind: "ready",
  required: 100,
  first: {
    power: clears ? 200 : 50,
    clears,
    margin: clears ? 1 : -0.5,
    marginal: false,
    points,
    objectives: [],
    minPoints: 300,
    sureObjectives: [],
  },
  second: null,
  shortfall: clears ? null : 0.5,
  capGains: [],
})

const plan = (value: QuestBattleEstimate | null): QuestBattlePlan => ({
  team: {} as QuestTeam,
  enemyPower: 100,
  estimate: value,
})

const battles = [
  battle(1, "Common"),
  battle(14, "Epic"),
  battle(15, "Legendary"),
  battle(17, "Mythic"),
]
const units = [
  {
    unitId: "ultraCalgar",
    rank: "Gold1" as const,
    progressionIndex: "Legendary:RedThreeStars" as const,
  },
  // Epic tops out at Gold1: no rank-up without ascending.
  {
    unitId: "ultraTigurius",
    rank: "Gold1" as const,
    progressionIndex: "Epic:RedThreeStars" as const,
  },
  // Not an allowed faction.
  {
    unitId: "orksWarboss",
    rank: "Silver1" as const,
    progressionIndex: "Legendary:RedThreeStars" as const,
  },
  {
    unitId: "bloodDante",
    rank: "Diamond1" as const,
    progressionIndex: "Mythic:OneBlueStar" as const,
  },
]
const factions: Record<string, string> = {
  ultraCalgar: "Ultramarines",
  ultraTigurius: "Ultramarines",
  orksWarboss: "Orks",
  bloodDante: "BloodAngels",
}
const current = new Map([
  [1, plan(estimate(true, 900))],
  [14, plan(estimate(false))],
  [15, plan(estimate(false, 1500))],
  [17, plan(estimate(false, 2000))],
])
// Calgar clears battle 15 from Gold3 and 17 from Diamond3; Dante clears 17 from Diamond2;
// Warboss would clear everything, but is not allowed.
const needs: Record<string, Partial<Record<number, Rank>>> = {
  ultraCalgar: { 15: "Gold3", 17: "Diamond3" },
  bloodDante: { 17: "Diamond2" },
  orksWarboss: { 14: "Silver2", 15: "Silver2", 17: "Silver2" },
}
const planned: string[] = []
const planner: QuestPlanner = (target, override) => {
  if (override)
    planned.push(`${override.unitId}@${override.rank}#${target.number}`)
  const need = override ? needs[override.unitId]?.[target.number] : undefined
  const base = current.get(target.number)?.estimate ?? null
  if (!override || !need || base?.kind !== "ready") return plan(base)
  return plan(
    rankIndex(override.rank) >= rankIndex(need)
      ? estimate(true, base.first.points)
      : base
  )
}

const rankUps = () =>
  questRankUps({
    battles,
    units,
    plans: current,
    planner,
    factionOf: (id) => factions[id],
    allowedFactionIds: ["Ultramarines", "BloodAngels"],
    featuredId: "bloodMephiston",
  })

describe("questRankUps", () => {
  it("lists each allowed unit once at the lowest rank that clears the most battles, most points first", () => {
    expect(
      rankUps().map(({ unitId, rank, battles: cleared, points }) => ({
        unitId,
        rank,
        cleared,
        points,
      }))
    ).toEqual([
      {
        unitId: "ultraCalgar",
        rank: "Diamond3",
        cleared: [15, 17],
        points: 3500,
      },
      { unitId: "bloodDante", rank: "Diamond2", cleared: [17], points: 2000 },
    ])
  })

  it("never ranks past a tier's cap or the unit's rarity, and skips tiers the cap keeps below its rank", () => {
    planned.length = 0
    rankUps()
    // Calgar's Legendary rarity tops out at Diamond3; the Epic tier caps at Gold1, his rank already.
    expect(planned.some((entry) => entry.includes("#14"))).toBe(false)
    expect(planned.some((entry) => entry.startsWith("ultraTigurius"))).toBe(
      false
    )
    expect(planned.some((entry) => entry.startsWith("orksWarboss"))).toBe(false)
    expect(planned).toContain("ultraCalgar@Diamond3#15")
  })

  it("lists nothing when every estimated battle already clears", () => {
    expect(
      questRankUps({
        battles,
        units,
        plans: new Map([
          [1, plan(estimate(true))],
          [14, plan(null)],
          [15, plan({ kind: "unknown" })],
        ]),
        planner,
        factionOf: (id) => factions[id],
        allowedFactionIds: ["Ultramarines"],
        featuredId: "bloodMephiston",
      })
    ).toEqual([])
  })
})

describe("clearPoints", () => {
  it("takes the first clearing team's points, else the second's, else null", () => {
    const failing = estimate(false)
    if (failing.kind !== "ready") throw new Error("ready")
    expect(clearPoints(estimate(true, 700))).toBe(700)
    expect(
      clearPoints({
        ...failing,
        second: {
          ...(
            estimate(true, 400) as Extract<
              QuestBattleEstimate,
              { kind: "ready" }
            >
          ).first,
          team: {} as QuestTeam,
          givenUp: [],
        },
      } as QuestBattleEstimate)
    ).toBe(400)
    expect(clearPoints(failing)).toBeNull()
    expect(clearPoints({ kind: "unknown" })).toBeNull()
    expect(clearPoints(null)).toBeNull()
  })
})
