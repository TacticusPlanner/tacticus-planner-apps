import { describe, expect, it, vi } from "vitest"
import { renderHook, waitFor } from "@/test/render"
import { seedGameCatalog, seedPlayerData } from "@/test/seed"

const goalsList = vi.hoisted(() => ({
  goalsById: new Map<string, unknown>(),
  loading: false,
  isError: false,
}))

vi.mock("@/entities/goal", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/goal")>()),
  useGoalsById: () => ({ ...goalsList, retry: () => {} }),
}))

// Pass-through that counts the per-goal computation runs.
const progressRuns = vi.hoisted(() => ({ count: 0 }))
vi.mock("./goal-progress", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./goal-progress")>()
  return {
    ...actual,
    computeGoalProgress: (
      ...args: Parameters<typeof actual.computeGoalProgress>
    ) => {
      progressRuns.count++
      return actual.computeGoalProgress(...args)
    },
  }
})

import { useGoalsOverviewMetrics } from "./use-goals-overview-metrics"

describe("useGoalsOverviewMetrics", () => {
  it("keeps the same map across re-renders with equal inputs, and a new one when an input changes", () => {
    goalsList.goalsById = new Map([
      [
        "goal-1",
        {
          goalId: "goal-1",
          entityId: "hero1",
          entityType: "Character",
          goalType: "Rank",
          config: { rank: { end: 1 } },
          dependsOn: [],
        },
      ],
    ])
    const { result, rerender } = renderHook(
      ({ ids }) => useGoalsOverviewMetrics(ids),
      { initialProps: { ids: ["goal-1"] } }
    )
    const first = result.current
    const runs = progressRuns.count

    // A freshly mapped id array with the same ids, as the Goals page passes every render: the
    // per-goal maths does not run again.
    rerender({ ids: ["goal-1"] })
    expect(result.current).toBe(first)
    expect(progressRuns.count).toBe(runs)

    rerender({ ids: ["goal-1", "goal-2"] })
    expect(result.current).not.toBe(first)
    expect([...result.current.keys()]).toEqual(["goal-1", "goal-2"])
  })
  it("shows a paused Ascension goal's orbs against the full stock, and leaves an active one to the plan", async () => {
    await seedGameCatalog({
      characters: [],
      mows: [{ id: "mow1", name: "Reanimator", alliance: "Xenos" }],
      "ascension-costs": [
        {
          id: "Common:OneStar",
          progression: "Common:OneStar",
          shards: 0,
          mythicShards: 0,
          orbs: 25,
          orbRarity: "Mythic",
        },
      ],
      "unlock-shard-costs": [],
    })
    await seedPlayerData({
      inventory: {
        orbs: {
          imperial: [],
          xenos: [{ rarity: "Mythic", amount: 35 }],
          chaos: [],
        },
      },
    })
    const goal = (goalId: string, status: string) =>
      [
        goalId,
        {
          goalId,
          status,
          entityId: "mow1",
          entityType: "Mow",
          goalType: "Ascension",
          config: {
            progression: { start: "Common:None", end: "Common:OneStar" },
          },
          dependsOn: [],
        },
      ] as const
    goalsList.goalsById = new Map<string, unknown>([
      goal("paused", "Paused"),
      goal("active", "Active"),
    ])
    const { result } = renderHook(() =>
      useGoalsOverviewMetrics(["paused", "active"])
    )
    await waitFor(() =>
      expect(result.current.get("paused")?.remaining).toMatchObject({
        orbsByType: {},
        orbPool: {
          neededByRarity: { Mythic: 25 },
          availableByRarity: { Mythic: 35 },
        },
      })
    )
    const active = result.current.get("active")?.remaining
    expect(active?.orbPool).toBeUndefined()
    expect(active?.orbsByType).toEqual({ Mythic: 25 })
  })
})
