// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { utharEvent } from "@/test/fixtures/legendary-events"

import { planWrites } from "./plan-create"
import { planSummaryFacts } from "./plan-summary.model"
import { EMPTY_PLAN, NOW_MS, RUN_3_START_MS, planInputs } from "./plan.fixtures"
import type { UpgradeRecommendation } from "./plan-upgrades"
import type { PlanSource } from "./use-plan-source"
import { clearCreatedPlan, saveCreatedPlan } from "./created-plan-storage"
import { clearPlanDraft } from "./plan-draft-storage"
import { seedOf } from "./plan-seeds"
import type { RecommendationsState } from "./use-plan-draft"
import {
  ECONOMY_SETTLE_MS,
  isTargetSettled,
  offersPlanAnyway,
  planAnywayTarget,
  usePlanDraft,
} from "./use-plan-draft"

// Stable across renders, like the real hook.
const FARMING = vi.hoisted(() => ({
  status: "ready",
  estimate: Object.assign(() => ({ days: 10, date: "2026-10-16" }), {
    together: (requests: readonly unknown[]) =>
      requests.map((_, index) => ({
        days: (index + 1) * 10,
        date: "2026-10-16",
        energy: 310,
        scarcest: null,
      })),
    missingOnslaughtAlliances: new Set<string>(),
    shardSources: () => undefined,
    manualOnlyUnitIds: new Set<string>(),
  }),
}))
vi.mock("@/features/upgrade-farming/model/use-upgrade-farming-days", () => ({
  useUpgradeFarmingDays: () => FARMING,
}))

/** The date of a farming day, today being day 1. */
const farmingDate = (day: number) =>
  new Date(NOW_MS + (day - 1) * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
/** The farming day the Goals page has every goal of the plan done on, each way: undefined while it is
 *  worked out. */
const PLACED = vi.hoisted(
  (): Record<"first" | "after", number | undefined> => ({
    first: undefined,
    after: undefined,
  })
)
vi.mock("@/features/goal-planning", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/features/goal-planning")>()
  const { useMemo } = await import("react")
  return {
    ...actual,
    useGoalPlacements: (
      units: Parameters<typeof actual.useGoalPlacements>[0]
    ) => {
      const { first, after } = PLACED
      // Stable while nothing changes, like the real hook.
      return useMemo(() => {
        const done = (days: number | undefined) =>
          days === undefined
            ? undefined
            : new Map(
                actual.placedGoalIds(units).map((goalId) => [
                  goalId,
                  {
                    days,
                    date: farmingDate(days),
                    status: "Estimated" as const,
                    energyTotal: 660,
                    raidsTotal: 1,
                  },
                ])
              )
        return {
          first: done(first),
          after: done(after),
          pausedGoalIds: new Set<string>(),
        }
      }, [units, first, after])
    },
  }
})

const runSliced = vi.hoisted(() => vi.fn())
vi.mock("./run-sliced", async (importOriginal) => {
  const original = await importOriginal<typeof import("./run-sliced")>()
  runSliced.mockImplementation(original.runSliced)
  return { ...original, runSliced }
})

const generateLaneTeams = vi.hoisted(() => vi.fn())
vi.mock("./plan-teams", async (importOriginal) => {
  const original = await importOriginal<typeof import("./plan-teams")>()
  generateLaneTeams.mockImplementation(original.generateLaneTeams)
  return { ...original, generateLaneTeams }
})

const SOURCE: Extract<PlanSource, { status: "ready" }> = {
  status: "ready",
  event: utharEvent,
  inputs: planInputs(),
  runDates: {
    starts: [],
    deadlineMs: RUN_3_START_MS + 7 * 24 * 60 * 60 * 1000,
    deadlineEstimated: true,
  },
  masterTotal: () => 0,
  hordeMultiplier: () => 1,
  goalTargets: new Map(),
}

const recommendation = (ceilingAfter: number) =>
  ({ ceilingAfter }) as UpgradeRecommendation

const done = (upgradedCeiling: number): RecommendationsState => ({
  status: "done",
  recommendations: [],
  upgradedCeiling,
  stop: { kind: "cap", cap: 12 },
})

describe("Plan anyway", () => {
  const target = { step: "blueStar", kind: "points", points: 10_000 } as const

  it("is offered once the search is over and the target stays out of reach", () => {
    expect(offersPlanAnyway(done(8000), target, 5000)).toBe(true)
    expect(offersPlanAnyway(done(10_000), target, 5000)).toBe(false)
    expect(offersPlanAnyway(done(8000), target, 10_000)).toBe(false)
    expect(
      offersPlanAnyway(
        { status: "running", recommendations: [], upgradedCeiling: 8000 },
        target,
        5000
      )
    ).toBe(false)
    expect(
      offersPlanAnyway(done(8000), { step: "blueStar", kind: "unreachable" }, 0)
    ).toBe(false)
  })

  it("searches for the target while on and still needed", () => {
    const base = { recommendations: done(8000), target, syncedCeiling: 5000 }
    expect(planAnywayTarget({ ...base, on: true })).toBe(10_000)
    expect(planAnywayTarget({ ...base, on: false })).toBeNull()
    expect(
      planAnywayTarget({ ...base, on: true, syncedCeiling: 10_000 })
    ).toBeNull()
    expect(
      planAnywayTarget({ ...base, on: true, recommendations: done(12_000) })
    ).toBeNull()
    // Keeps searching while the exploring search reruns after a run-input edit.
    expect(
      planAnywayTarget({
        ...base,
        on: true,
        recommendations: {
          status: "running",
          recommendations: [],
          upgradedCeiling: 5000,
        },
      })
    ).toBe(10_000)
  })
})

describe("isTargetSettled", () => {
  const target = { kind: "points", points: 10_000 } as const
  const stop = { kind: "cap", cap: 12 } as const
  const running = (ceilings: number[]) =>
    ({
      status: "running",
      recommendations: ceilings.map(recommendation),
      upgradedCeiling: ceilings.at(-1) ?? 0,
    }) as const

  it("waits while the run inputs settle, even once the search is done", () => {
    expect(
      isTargetSettled({
        settling: true,
        recommendations: { ...running([]), status: "done", stop },
        target,
        syncedCeiling: 12_000,
        awaitsSeeds: false,
      })
    ).toBe(false)
  })

  it("settles at once when the target is reachable now", () => {
    expect(
      isTargetSettled({
        settling: false,
        recommendations: running([]),
        target,
        syncedCeiling: 10_000,
        awaitsSeeds: false,
      })
    ).toBe(true)
  })

  it("waits for the upgrades the list starts with, even for a target within reach", () => {
    const settled = (recommendations: RecommendationsState) =>
      isTargetSettled({
        settling: false,
        recommendations,
        target,
        syncedCeiling: 10_000,
        awaitsSeeds: true,
      })
    expect(settled({ status: "estimating" })).toBe(false)
    expect(settled(running([]))).toBe(false)
    expect(settled(running([10_000]))).toBe(true)
    expect(settled({ status: "unavailable" })).toBe(true)
  })

  it("settles while the search runs once a recommendation reaches the target", () => {
    const settled = (ceilings: number[]) =>
      isTargetSettled({
        settling: false,
        recommendations: running(ceilings),
        target,
        syncedCeiling: 6136,
        awaitsSeeds: false,
      })
    expect(settled([8000, 9100])).toBe(false)
    expect(settled([8000, 9100, 10_450])).toBe(true)
  })

  it("settles once the search is over or unavailable", () => {
    for (const recommendations of [
      { ...running([8000]), status: "done", stop } as const,
      { status: "unavailable" } as const,
    ]) {
      expect(
        isTargetSettled({
          settling: false,
          recommendations,
          target,
          syncedCeiling: 6136,
          awaitsSeeds: false,
        })
      ).toBe(true)
    }
  })
})

describe("usePlanDraft", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    runSliced.mockClear()
    generateLaneTeams.mockClear()
  })
  afterEach(() => {
    vi.useRealTimers()
    clearPlanDraft(utharEvent.id)
  })

  it("keeps the target, run and run inputs across a remount, as after a reload (LE audit 4, W1)", () => {
    const first = renderHook(() => usePlanDraft(SOURCE, null))
    const later = first.result.current.runs.at(-1)
    act(() => {
      if (later !== undefined) first.result.current.chooseHorizon(later)
    })
    first.unmount()

    const { result } = renderHook(() => usePlanDraft(SOURCE, null))
    expect(result.current.horizon).toBe(later)
  })

  it("drops the kept ticks when the wizard opens on another target", () => {
    const first = renderHook(() => usePlanDraft(SOURCE, null))
    act(() => first.result.current.chooseTarget("fiveStars"))
    first.unmount()

    const same = renderHook(() => usePlanDraft(SOURCE, "fiveStars"))
    expect(same.result.current.restored).toBe(true)
    same.unmount()
    const other = renderHook(() => usePlanDraft(SOURCE, "unlock"))
    expect(other.result.current.target).toBe("unlock")
  })

  it("restarts the search once, 400 ms after the last of several run-input clicks", () => {
    const { result } = renderHook(() => usePlanDraft(SOURCE, null))
    const run = result.current.runs[0]!
    const starts = runSliced.mock.calls.length
    const before = result.current.planEconomy

    for (let click = 1; click <= 4; click++) {
      act(() => result.current.changeRun(run, { regularMissions: click }))
      // The field follows each click; the verdicts and the search do not yet.
      expect(result.current.runValues(run).regularMissions).toBe(click)
      expect(result.current.planEconomy).toBe(before)
      expect(result.current.settling).toBe(true)
      expect(result.current.targetSettled).toBe(false)
      act(() => {
        vi.advanceTimersByTime(150)
      })
    }
    expect(runSliced).toHaveBeenCalledTimes(starts)

    act(() => {
      vi.advanceTimersByTime(ECONOMY_SETTLE_MS - 150)
    })
    expect(result.current.settling).toBe(false)
    expect(result.current.planEconomy).toBe(result.current.economy)
    expect(runSliced).toHaveBeenCalledTimes(starts + 1)
  })

  it("follows the account's Show paid options when it changes while the wizard is open", () => {
    const { result, rerender } = renderHook(
      ({ paid }: { paid: boolean | undefined }) =>
        usePlanDraft(SOURCE, null, paid),
      { initialProps: { paid: undefined as boolean | undefined } }
    )
    const initial = result.current.economy.showPaidOptions

    rerender({ paid: !initial })
    expect(result.current.economy.showPaidOptions).toBe(!initial)
    // The draft's run inputs are kept.
    expect(result.current.economy.runs).toBe(SOURCE.inputs.plan.runs)
  })

  it("does not restart the search on a re-render with unchanged inputs", () => {
    const { rerender } = renderHook(() => usePlanDraft(SOURCE, null))
    const starts = runSliced.mock.calls.length
    rerender()
    act(() => {
      vi.advanceTimersByTime(ECONOMY_SETTLE_MS)
    })
    expect(runSliced).toHaveBeenCalledTimes(starts)
  })

  it("does not regenerate lane teams when a re-render reuses the same rosters", () => {
    const { rerender } = renderHook(() => usePlanDraft(SOURCE, null))
    const generated = generateLaneTeams.mock.calls.length
    expect(generated).toBeGreaterThan(0)
    rerender()
    expect(generateLaneTeams).toHaveBeenCalledTimes(generated)
  })
})

describe("usePlanDraft team edits", () => {
  afterEach(() => clearPlanDraft(utharEvent.id))

  const stored = {
    id: "melee",
    laneId: "alpha" as const,
    name: "Melee",
    sortOrder: 0,
    memberUnitIds: ["ultraCalgar", "ultraTitus", "ultraApothecary"],
    reserveUnitId: null,
    objectiveIndexes: [0],
    runDepths: [],
  }
  const source = {
    ...SOURCE,
    inputs: planInputs({ plan: { ...EMPTY_PLAN, teams: [stored] } }),
  }
  const writesOf = (draft: ReturnType<typeof usePlanDraft>) =>
    planWrites({
      plan: draft.inputs.plan,
      teams: draft.evaluation.teams,
      chains: draft.chains,
      runs: draft.runs,
      economy: draft.economy,
    })

  it("turns an edited stored team into one update, not a removal and a creation", () => {
    const { result } = renderHook(() => usePlanDraft(source, null))
    const team = result.current.evaluation.teams.find(
      (entry) => entry.storedId === "melee"
    )!
    act(() =>
      result.current.editTeam(team, {
        name: "Melee",
        memberUnitIds: ["ultraCalgar", "ultraTitus", "ultraTigurius"],
        reserveUnitId: null,
        objectiveIndexes: [0],
      })
    )
    const alpha = writesOf(result.current).lanes.find(
      (lane) => lane.laneId === "alpha"
    )!
    expect(alpha.remove).toEqual([])
    expect(alpha.update.map((entry) => entry.storedId)).toEqual(["melee"])
    expect(alpha.update[0]!.memberUnitIds).toContain("ultraTigurius")
  })

  it("uses the depth set in the editor on every plan run and sends it with the update", () => {
    const { result } = renderHook(() => usePlanDraft(source, null))
    const team = result.current.evaluation.teams.find(
      (entry) => entry.storedId === "melee"
    )!
    act(() =>
      result.current.editTeam(team, {
        name: team.name,
        memberUnitIds: team.memberUnitIds,
        reserveUnitId: team.reserveUnitId,
        objectiveIndexes: team.objectiveIndexes,
        depthOverride: 1,
      })
    )
    const edited = result.current.evaluation.teams.find(
      (entry) => entry.storedId === "melee"
    )!
    expect(Object.keys(edited.depthByRun).length).toBeGreaterThan(0)
    expect(Object.values(edited.depthByRun).every((depth) => depth === 1)).toBe(
      true
    )
    const alpha = writesOf(result.current).lanes.find(
      (lane) => lane.laneId === "alpha"
    )!
    expect(alpha.update[0]).toMatchObject({
      storedId: "melee",
      depthOverride: 1,
    })
  })

  it("creates an added team", () => {
    const { result } = renderHook(() => usePlanDraft(source, null))
    act(() =>
      result.current.addTeam("beta", {
        name: "Mine",
        memberUnitIds: ["ultraCalgar", "ultraTitus", "ultraApothecary"],
        reserveUnitId: null,
        objectiveIndexes: [],
      })
    )
    const beta = writesOf(result.current).lanes.find(
      (lane) => lane.laneId === "beta"
    )!
    expect(beta.create.some((entry) => entry.name === "Mine")).toBe(true)
  })

  it("keeps team edits across a remount, and a new team never reuses a restored key", () => {
    const values = {
      name: "Mine",
      memberUnitIds: ["a", "b", "c"],
      reserveUnitId: null,
      objectiveIndexes: [0],
      depthOverride: null,
    }
    const first = renderHook(() => usePlanDraft(source, null))
    act(() => first.result.current.addTeam("beta", values))
    const team = first.result.current.evaluation.teams.find(
      (entry) => entry.storedId === "melee"
    )!
    act(() => first.result.current.removeTeam(team))
    first.unmount()

    const { result } = renderHook(() => usePlanDraft(source, null))
    expect(result.current.restored).toBe(true)
    expect(result.current.removedTeams.get("melee")?.name).toBe("Melee")
    act(() => result.current.addTeam("gamma", { ...values, name: "Mine 2" }))
    const mine = result.current.evaluation.teams.filter((entry) =>
      entry.name.startsWith("Mine")
    )
    expect(mine).toHaveLength(2)
    expect(new Set(mine.map((entry) => entry.key)).size).toBe(2)
  })

  const edit = {
    name: "Melee",
    memberUnitIds: ["ultraCalgar", "ultraTitus", "ultraTigurius"],
    reserveUnitId: null,
    objectiveIndexes: [0],
  }
  const teamsAs = (teams: (typeof stored)[]) => ({
    ...SOURCE,
    inputs: planInputs({ plan: { ...EMPTY_PLAN, teams } }),
  })

  it("keeps a restored edit only while the stored team is still the one it was made on", () => {
    const first = renderHook(() => usePlanDraft(source, null))
    act(() =>
      first.result.current.editTeam(
        first.result.current.evaluation.teams.find(
          (entry) => entry.storedId === "melee"
        )!,
        edit
      )
    )
    first.unmount()
    const membersOn = (teams: (typeof stored)[]) => {
      const view = renderHook(() => usePlanDraft(teamsAs(teams), null))
      const team = view.result.current.evaluation.teams.find(
        (entry) => entry.storedId === "melee"
      )
      view.unmount()
      return { members: team?.memberUnitIds, edited: team?.edited }
    }
    expect(membersOn([stored])).toEqual({
      members: edit.memberUnitIds,
      edited: true,
    })
    // Renamed on the event page since: Create must not put the older version back.
    expect(membersOn([{ ...stored, name: "Mine now" }])).toEqual({
      members: stored.memberUnitIds,
      edited: false,
    })
  })

  it("does not list an added team twice once Create has saved it", () => {
    const first = renderHook(() => usePlanDraft(teamsAs([]), null))
    act(() => first.result.current.addTeam("alpha", edit))
    first.unmount()
    const { result } = renderHook(() =>
      usePlanDraft(
        teamsAs([
          {
            ...stored,
            id: "saved",
            memberUnitIds: edit.memberUnitIds.toReversed(),
          },
        ]),
        null
      )
    )
    const same = result.current.evaluation.teams.filter(
      (team) =>
        team.laneId === "alpha" &&
        edit.memberUnitIds.every((id) => team.memberUnitIds.includes(id))
    )
    expect(same.map((team) => team.storedId)).toEqual(["saved"])
  })

  it("measures what the upgrades add on the same team changes, and as done in Plan anyway", () => {
    const { result } = renderHook(() => usePlanDraft(source, null))
    const facts = () => {
      const summary = planSummaryFacts(result.current)
      return summary?.kind === "points" ? summary : undefined
    }
    act(() => result.current.tickNone())
    const team = result.current.evaluation.teams.find(
      (entry) => entry.storedId === "melee"
    )!
    act(() => result.current.removeTeam(team))
    // Without upgrades there is nothing to add, whatever the teams.
    expect(facts()?.fromUpgrades).toBe(0)
    expect(result.current.withoutUpgradesCeiling).toBe(
      result.current.evaluation.ceiling
    )
    expect(
      planSummaryFacts({
        ...result.current,
        planAnyway: {
          ...result.current.planAnyway,
          active: true,
          ceiling: result.current.withoutUpgradesCeiling! + 170,
        },
      })
    ).toMatchObject({ fromUpgrades: 170 })
  })

  it("keeps a removed team removed until its own Undo", () => {
    const { result } = renderHook(() => usePlanDraft(source, null))
    const team = result.current.evaluation.teams.find(
      (entry) => entry.storedId === "melee"
    )!
    act(() => result.current.removeTeam(team))
    expect(result.current.removedTeams.get("melee")?.name).toBe("Melee")
    expect(
      result.current.evaluation.teams.some((entry) => entry.key === "melee")
    ).toBe(false)
    act(() => result.current.undoRemove("melee"))
    expect(result.current.removedTeams.size).toBe(0)
    expect(
      result.current.evaluation.teams.some((entry) => entry.key === "melee")
    ).toBe(true)
  })
})

describe("usePlanDraft on the plan created last", () => {
  afterEach(() => {
    clearPlanDraft(utharEvent.id)
    clearCreatedPlan(utharEvent.id)
  })

  const searched = async (source = SOURCE) => {
    const view = renderHook(
      (props: { source: typeof SOURCE }) => usePlanDraft(props.source, null),
      { initialProps: { source } }
    )
    await searchOver(view.result)
    return view
  }
  const searchOver = (result: { current: ReturnType<typeof usePlanDraft> }) =>
    waitFor(() => expect(result.current.recommendations.status).toBe("done"), {
      timeout: 5000,
    })
  const listOf = (draft: ReturnType<typeof usePlanDraft>) =>
    "recommendations" in draft.shownRecommendations
      ? draft.shownRecommendations.recommendations
      : []
  const tickedUnits = (draft: ReturnType<typeof usePlanDraft>) =>
    listOf(draft)
      .filter((_, index) => draft.ticked.has(index))
      .map((entry) => entry.unitId)
  /** Creates the plan as the wizard does. */
  const create = (draft: ReturnType<typeof usePlanDraft>) => {
    saveCreatedPlan(utharEvent.id, SOURCE.inputs.roster, draft.createdRecord()!)
    clearPlanDraft(utharEvent.id)
  }

  it("ticks its upgrades until Just enough is pressed, also after a reload", async () => {
    const first = await searched()
    const enough = tickedUnits(first.result.current)
    expect(enough.length).toBeGreaterThan(1)
    act(() => first.result.current.tickNone())
    act(() => first.result.current.toggle(0))
    create(first.result.current)
    first.unmount()

    const { result, unmount } = await searched()
    expect(tickedUnits(result.current)).toEqual(enough.slice(0, 1))
    expect(result.current.tickMode).toBeNull()
    expect(result.current.restored).toBe(true)
    act(() => result.current.tickAll())
    act(() => result.current.tickJustEnough())
    expect(tickedUnits(result.current)).toEqual(enough)
    expect(result.current.tickMode).toBe("justEnough")
    unmount()
    const again = await searched()
    expect(tickedUnits(again.result.current)).toEqual(enough)
  })

  /** The roster after a sync that brought these units to Gold2. */
  const raised = (unitIds: readonly string[]) => ({
    ...SOURCE,
    inputs: {
      ...SOURCE.inputs,
      roster: SOURCE.inputs.roster.map((unit) =>
        unitIds.includes(unit.unitId)
          ? { ...unit, rank: "Gold2" as const }
          : unit
      ),
    },
  })
  /** What a wizard with nothing kept ticks on a roster. */
  const freshTicks = async (source: typeof SOURCE) => {
    const { result, unmount } = await searched(source)
    const units = tickedUnits(result.current)
    unmount()
    clearPlanDraft(utharEvent.id)
    return units
  }

  it("searches afresh once Update plan brings a changed roster", async () => {
    const first = await searched()
    const [unit] = tickedUnits(first.result.current)
    act(() => first.result.current.tickNone())
    act(() => first.result.current.toggle(1))
    create(first.result.current)
    first.unmount()
    const updated = raised([unit!])

    const { result, rerender } = await searched()
    expect(result.current.tickMode).toBeNull()
    rerender({ source: updated })
    await searchOver(result)
    const ticked = tickedUnits(result.current)
    expect(result.current.tickMode).toBe("justEnough")
    expect(ticked).toEqual(await freshTicks(updated))
  })

  it("does not suggest a team again that was removed before Create", async () => {
    const first = await searched()
    const team = first.result.current.evaluation.teams[0]!
    act(() => first.result.current.removeTeam(team))
    create(first.result.current)
    first.unmount()

    const { result } = await searched()
    expect(
      result.current.evaluation.teams.map((entry) => entry.key)
    ).not.toContain(team.key)
  })

  it("unticks an own upgrade that is taken out, even when the search suggests the same one", async () => {
    const { result } = await searched()
    const suggested = listOf(result.current)[0]!
    act(() => result.current.tickNone())
    act(() => result.current.addOwn(seedOf(suggested)))
    await searchOver(result)
    expect(tickedUnits(result.current)).toEqual([suggested.unitId])
    act(() => result.current.removeOwn(suggested.unitId))
    await searchOver(result)
    expect(listOf(result.current).map((entry) => entry.unitId)).toContain(
      suggested.unitId
    )
    expect(tickedUnits(result.current)).toEqual([])
  })

  it("ticks nothing in place of own upgrades the roster has reached", async () => {
    const units = ["ultraCalgar", "ultraTitus", "ultraTigurius"]
    const updated = raised(units)
    const expected = await freshTicks(updated)
    const { result, rerender } = await searched()
    for (const unitId of units) {
      act(() => result.current.addOwn({ unitId, rank: "Gold2" }))
    }
    await searchOver(result)
    expect(tickedUnits(result.current).slice(0, 3)).toEqual(units)
    rerender({ source: updated })
    await searchOver(result)
    expect(tickedUnits(result.current)).toEqual(expected)
  })
})

describe("usePlanDraft dates its ticked upgrades as the Goals page does", () => {
  afterEach(() => {
    clearPlanDraft(utharEvent.id)
    PLACED.first = undefined
    PLACED.after = undefined
  })
  const DAY_MS = 24 * 60 * 60 * 1000
  const AFTER_RUN_3 = (RUN_3_START_MS - NOW_MS) / DAY_MS + 10

  const searched = async (source = SOURCE) => {
    const { result } = renderHook(() => usePlanDraft(source, null))
    await waitFor(
      () => expect(result.current.recommendations.status).toBe("done"),
      { timeout: 5000 }
    )
    expect(result.current.ticked.has(0)).toBe(true)
    return result
  }

  it("shows no date until the Goals page's are worked out", async () => {
    const result = await searched()
    expect(result.current.farmingOf(0)?.undated).toBe("pending")
  })

  it("follows the order of goals: First when only that is ready for the run, else as chosen", async () => {
    PLACED.first = 5
    PLACED.after = AFTER_RUN_3
    const result = await searched()
    expect(result.current.goals.placement).toBe("first")
    expect(result.current.farmingOf(0)).toMatchObject({
      days: 5,
      readyMs: NOW_MS + 5 * DAY_MS,
    })
    expect(result.current.readySoonerFirst).toBe(0)
    expect(result.current.countedUpgrades).toBe(result.current.ticked.size)
    const inTime = result.current.evaluation.ceiling ?? 0

    act(() => result.current.goals.choose("after"))
    expect(result.current.farmingOf(0)).toMatchObject({
      days: AFTER_RUN_3,
      firstRun: null,
    })
    expect(result.current.readySoonerFirst).toBe(result.current.ticked.size)
    // Late for the run, none of them is in its points.
    expect(result.current.countedUpgrades).toBe(0)
    expect(result.current.evaluation.ceiling).toBeLessThan(inTime)
  })

  it("keeps an unticked upgrade's own estimate", async () => {
    PLACED.first = 5
    PLACED.after = 5
    const result = await searched()
    act(() => result.current.tickNone())
    expect(result.current.farmingOf(0)).toMatchObject({ energy: 310 })
  })
})
