import { beforeEach, describe, expect, it, vi } from "vitest"
import { renderHook } from "@/test/render"
import { Rank, rankIndex, upgradeIdSchema } from "@workspace/game-domain"

import { levelRules } from "@/test/fixtures/level-rules"

const upgradeId = upgradeIdSchema.parse("mat")
const upgrade = {
  id: upgradeId,
  label: "Material",
  rarity: "Common",
  crafted: false,
  recipe: [],
  farmLocations: [],
}

const reads = vi.hoisted(() => ({
  goalsById: new Map<string, unknown>(),
  catalog: {} as Record<string, unknown>,
  chunks: {} as Record<string, unknown>,
}))
vi.mock("@/entities/goal", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/goal")>()),
  useGoalsById: () => ({ goalsById: reads.goalsById }),
}))
vi.mock("../shared/use-goal-catalog", () => ({
  useGoalCatalog: () => reads.catalog,
}))
vi.mock("@/shared/local-data", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/local-data")>()),
  usePlayerChunk: (key: string) => reads.chunks[key],
}))

vi.mock("@/entities/goal-farming", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/goal-farming")>()),
  useLevelRules: () => levelRules,
}))

import { useGoalMaterials } from "./use-goal-materials"
import { EMPTY_PLAN_INSIGHTS_RESULT } from "./use-plan-insights.domain"

const goal = (status: "Active" | "Paused") => ({
  goalId: "g1",
  entityType: "Character",
  entityId: "hero1",
  goalType: "Rank",
  status,
  config: {
    rank: {
      start: rankIndex(Rank.Stone1),
      startPointFive: false,
      startAppliedUpgrades: 0,
      end: rankIndex(Rank.Stone2),
      endPointFive: false,
      endAppliedUpgrades: 0,
    },
    farmingStrategy: "TotalUpgrades",
  },
  dependsOn: [],
})

/** The plan gives the goal 1 of the 3 owned pieces: a goal ranked ahead takes the other two. */
const plannedResult = {
  ...EMPTY_PLAN_INSIGHTS_RESULT,
  plannedGoalIds: ["g1"],
  upgradeNeedsByGoalId: new Map([
    ["g1", [{ id: upgradeId, need: 4, short: 3 }]],
  ]),
}

const planRetry = vi.fn()
const run = (result = EMPTY_PLAN_INSIGHTS_RESULT, loading = false) =>
  renderHook(() =>
    useGoalMaterials("g1", { result, loading, retry: planRetry })
  ).result.current
const read = (...args: Parameters<typeof run>) => run(...args).state

beforeEach(() => {
  planRetry.mockReset()
  reads.goalsById = new Map([["g1", goal("Active")]])
  reads.catalog = {
    upgradesById: new Map([[upgradeId, upgrade]]),
    upgradesReady: true,
    catalogReadError: false,
    getCharacter: () => ({
      id: "hero1",
      name: "Hero One",
      rankUpUpgrades: [
        {
          rank: Rank.Stone1,
          upgradeIds: [upgradeId, upgradeId, upgradeId, upgradeId],
        },
      ],
    }),
    charactersById: new Map([
      ["hero1", { id: "hero1", initialRarity: "Common", shardLocations: [] }],
    ]),
    mowsById: new Map(),
    ascensionCostsById: new Map(),
    unlockShardCostsById: new Map(),
  }
  reads.chunks = {
    "inventory-upgrades": {
      status: "ready",
      data: [{ upgradeId, amount: 3 }],
    },
    characters: { status: "ready", data: new Map() },
    mows: { status: "ready", data: new Map() },
    inventory: { status: "ready", data: [] },
  }
})

describe("useGoalMaterials", () => {
  it("reads an Active goal's share of the stock from the plan", () => {
    expect(read(plannedResult)).toMatchObject({
      status: "ready",
      inPlan: true,
      materials: [{ need: 4, held: 1, missing: 3, takenAhead: 2 }],
    })
  })

  it("counts the whole stock toward a Paused goal", () => {
    reads.goalsById = new Map([["g1", goal("Paused")]])

    expect(read()).toMatchObject({
      status: "ready",
      inPlan: false,
      materials: [{ need: 4, held: 3, missing: 1, takenAhead: 0 }],
    })
  })

  it("works out a Paused goal's level-up XP and gold, which the plan leaves out", () => {
    reads.goalsById = new Map([["g1", goal("Paused")]])
    const unit = {
      rank: Rank.Stone1,
      xpLevel: 1,
      xp: 0,
      appliedUpgradeSlots: [],
    }
    reads.chunks.characters = {
      status: "ready",
      data: new Map([["hero1", unit]]),
    }

    const state = read()
    const level = state.status === "ready" ? state.level : undefined
    expect(level?.chargedXp).toBeGreaterThan(0)
    expect(level?.gold).toBeGreaterThan(0)
    expect(read(plannedResult)).not.toHaveProperty("level")
  })

  it("waits for the plan of an Active goal, and fails when the plan leaves it out", () => {
    expect(read(undefined, true)).toEqual({ status: "loading" })
    expect(read()).toEqual({ status: "error" })
  })

  it("waits for the inventory and fails when it can't be read", () => {
    reads.chunks["inventory-upgrades"] = { status: "loading" }
    expect(read(plannedResult)).toEqual({ status: "loading" })
    reads.chunks["inventory-upgrades"] = { status: "error" }
    expect(read(plannedResult)).toEqual({ status: "error" })
  })

  it("retries the plan and each read that failed", () => {
    const failed = vi.fn()
    const fine = vi.fn()
    reads.chunks["inventory-upgrades"] = { status: "error", retry: failed }
    reads.chunks.mows = { status: "ready", data: new Map(), retry: fine }

    run(plannedResult).retry()

    expect(planRetry).toHaveBeenCalledOnce()
    expect(failed).toHaveBeenCalledOnce()
    expect(fine).not.toHaveBeenCalled()
  })

  it("says how much goals ranked ahead already cover", () => {
    expect(
      read({
        ...plannedResult,
        upgradeCoverageByGoalId: new Map([["g1", "partial"]]),
      })
    ).toMatchObject({ coverage: "partial" })
  })
})
