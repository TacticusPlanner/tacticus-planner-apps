import { describe, expect, it } from "vitest"

import type { TokenPlanView } from "@/features/legendary-event-tokens"

import {
  bestStepWithinReach,
  ceilingOf,
  draftTokenView,
  stepBeyond,
  stepTargets,
  stepVerdict,
} from "./plan-ceiling"
import type { StepTarget } from "./plan-ceiling"
import {
  NO_TEAM_ADJUSTMENTS,
  createPlanEvaluator,
  coversObjectives,
  objectivesAddedBySameUnits,
  storedTeamsCeiling,
  teamSwaps,
} from "./plan-evaluator"
import {
  MAX_PLAN_TEAMS_PER_LANE,
  storedDrafts,
  syncedDepthBelowPlan,
} from "./plan-teams"
import type { DraftTeam } from "./plan-teams"
import {
  ENOUGH_PLAN_UPGRADES,
  MAX_PLAN_UPGRADES,
  allReady,
  chosenFrom,
  doneByDate,
  farmedTogether,
  previewUpgrade,
  recommendUpgrades,
  recommendUpgradesNow,
} from "./plan-upgrades"
import { defaultPlanRun, projectedRosters } from "./plan-inputs"
import { upgradeSeeds } from "./plan-seeds"
import { runSliced } from "./run-sliced"
import type { SliceClock } from "./run-sliced"
import {
  EMPTY_PLAN,
  NOW_MS,
  RUN_3_START_MS,
  farmOneByOne,
  planInputs,
} from "./plan.fixtures"
import { teamClearEstimate } from "@/entities/legendary-event"
import type { LegendaryEventTeam } from "@/entities/legendary-event"

const economy = { runs: [], showPaidOptions: false }
const DAY_MS = 24 * 60 * 60 * 1000

describe("team generation", () => {
  it("fills Alpha from suggestions on the synced roster", () => {
    const { teams, ceiling } = createPlanEvaluator(
      planInputs(),
      economy
    ).evaluate([])
    const alpha = teams.filter((team) => team.laneId === "alpha")
    expect(alpha.length).toBeGreaterThan(0)
    expect(alpha.length).toBeLessThanOrEqual(MAX_PLAN_TEAMS_PER_LANE)
    expect(alpha.every((team) => team.storedId === null)).toBe(true)
    expect(alpha[0]!.depthByRun[2]).toBeGreaterThan(0)
    expect(ceiling).toBeGreaterThan(0)
  })

  it("reads a lane's own config, so its objective factors lower the teams", () => {
    const inputs = planInputs()
    const factor = {
      unitIds: new Set(inputs.units.map((unit) => unit.id as string)),
      factor: 0.3,
    }
    const depths = (lanes: typeof inputs.lanes) =>
      createPlanEvaluator({ ...inputs, lanes }, economy)
        .evaluate([])
        .teams.map((team) => team.depthByRun[2] ?? 0)
    const lowered = inputs.lanes.map((lane) => ({
      ...lane,
      config: { ...inputs.config, coverageFactors: [factor] },
    }))
    expect(Math.max(...depths(lowered))).toBeLessThan(
      Math.max(...depths(inputs.lanes))
    )
  })

  it("measures the ceiling at the end of the horizon run", () => {
    const view = {
      kind: "ready",
      forecast: {
        runs: [
          { run: 2, endingPoints: 9000 },
          { run: 3, endingPoints: 15_000 },
        ],
      },
    } as unknown as TokenPlanView
    expect(ceilingOf(view, 2)).toBe(9000)
    expect(ceilingOf(view, 3)).toBe(15_000)
    expect(ceilingOf(view)).toBe(15_000)
    // A horizon before the forecast's first run reads that run.
    expect(ceilingOf(view, 1)).toBe(9000)
  })

  it("keeps the user's teams first", () => {
    const inputs = planInputs({
      plan: {
        ...EMPTY_PLAN,
        teams: [
          {
            id: "melee",
            laneId: "alpha",
            name: "Melee",
            sortOrder: 0,
            memberUnitIds: ["ultraCalgar", "ultraTitus", "ultraApothecary"],
            reserveUnitId: null,
            objectiveIndexes: [0],
            runDepths: [],
          },
        ],
      },
    })
    const { teams } = createPlanEvaluator(inputs, economy).evaluate([])
    expect(teams[0]).toMatchObject({ key: "melee", storedId: "melee" })
    expect(storedDrafts(inputs, inputs.lanes[0]!, inputs.plan.teams)).toEqual([
      expect.objectContaining({ key: "melee", objectiveIndexes: [0] }),
    ])
  })

  it("offers Safe first on Review, with likely clears after the run's safe ones", () => {
    const base = planInputs()
    // Bands around the headline ratio, as the live config has.
    const inputs = planInputs({
      config: {
        ...base.config,
        curve: {
          referencePower: 10_000,
          exponent: 0,
          sureRatio: 2.5,
          stretchRatio: 1,
        },
      },
    })
    const { teams } = createPlanEvaluator(inputs, economy).evaluate([])
    const banded = teams.find(
      (team) => (team.sureDepthByRun?.[2] ?? 99) < team.depthByRun[2]!
    )
    expect(banded).toBeDefined()

    const view = draftTokenView(inputs, teams, economy, {
      teamName: (team) => team.id,
      missions: undefined,
    })
    if (view.kind !== "ready") throw new Error("The plan is not ready")
    const run = view.byRun!.sections[0]!
    const likely = (view.safeFirstOrder?.tokens ?? [])
      .slice(run.start, run.start + run.count)
      .map(
        (token) =>
          token.battleIndex >=
          teams.find((team) => team.key === token.teamId)!.sureDepthByRun![2]!
      )
    expect(likely).toContain(true)
    expect(view.safeFirstOrder?.tokens).toHaveLength(view.plan.tokens.length)
    // The upgrade search doesn't build it.
    expect(draftTokenView(inputs, teams, economy)).toMatchObject({
      safeFirstOrder: null,
    })
  })

  it("counts a depth set in the wizard as safe", () => {
    const inputs = planInputs()
    const [team] = createPlanEvaluator(inputs, economy).evaluate([]).teams
    const { teams } = createPlanEvaluator(inputs, economy, {
      ...NO_TEAM_ADJUSTMENTS,
      added: [{ ...team!, key: "mine", depthOverride: 3 }],
    }).evaluate([])
    expect(teams.find((entry) => entry.key === "mine")).toMatchObject({
      depthByRun: { 2: 3 },
      sureDepthByRun: { 2: null },
    })
  })

  it("gives a later run the upgraded unit's depth", () => {
    const inputs = planInputs()
    const evaluator = createPlanEvaluator(inputs, economy)
    const before = evaluator.evaluate([])
    const calgar = before.teams.find((team) =>
      team.memberUnitIds.includes("ultraCalgar")
    )!
    const after = evaluator.evaluate([
      {
        unitId: "ultraCalgar",
        step: {
          kind: "ascension",
          progression: "Legendary:RedFiveStars",
          unit: {
            ...inputs.roster[0]!,
            rank: "Diamond3",
            progressionIndex: "Legendary:RedFiveStars",
          },
        },
        readyMs: NOW_MS + 10 * DAY_MS,
      },
    ])
    const upgraded = after.teams.find((team) => team.key === calgar.key)
    expect(upgraded?.depthByRun[2]).toBe(calgar.depthByRun[2])
    expect(upgraded?.depthByRun[3]).toBeGreaterThan(calgar.depthByRun[3]!)
  })
})

const storedTeam = (
  memberUnitIds: string[],
  depth: number | null
): LegendaryEventTeam => ({
  id: "mine",
  laneId: "alpha",
  name: "Mine",
  sortOrder: 0,
  memberUnitIds,
  reserveUnitId: null,
  objectiveIndexes: [],
  runDepths:
    depth === null
      ? []
      : ([2, 3] as const).map((run) => ({
          run,
          expectedBattleClears: depth,
          expectedBattleClearsSource: "manual" as const,
          recordedAt: "",
        })),
})

const withTeam = (team: LegendaryEventTeam) =>
  planInputs({ plan: { ...EMPTY_PLAN, teams: [team] } })

describe("kept teams", () => {
  const STRONG = ["ultraCalgar", "ultraTitus", "ultraApothecary"]

  it("uses the estimate when it beats a kept team's saved depth", () => {
    const estimate = createPlanEvaluator(
      withTeam(storedTeam(STRONG, null)),
      economy
    )
      .evaluate([])
      .teams.find((team) => team.key === "mine")!.depthByRun[2]!
    expect(estimate).toBeGreaterThan(1)
    const stale = createPlanEvaluator(withTeam(storedTeam(STRONG, 1)), economy)
      .evaluate([])
      .teams.find((team) => team.key === "mine")!
    expect(stale.depthByRun[2]).toBe(estimate)
    const deeper = createPlanEvaluator(
      withTeam(storedTeam(STRONG, estimate + 3)),
      economy
    )
      .evaluate([])
      .teams.find((team) => team.key === "mine")!
    expect(deeper.depthByRun[2]).toBe(estimate + 3)
  })

  it("keeps a kept team's saved battles safe when its estimate is deeper", () => {
    const { config } = planInputs()
    const mine = (saved: number | null) => {
      const inputs = {
        ...withTeam(storedTeam(STRONG, saved)),
        config: {
          ...config,
          // A strict safe ratio leaves room for a saved depth between safe and estimated.
          curve: {
            referencePower: 10_000,
            exponent: 0,
            sureRatio: 20,
            stretchRatio: 1,
          },
        },
      }
      return createPlanEvaluator(inputs, economy)
        .evaluate([])
        .teams.find((team) => team.key === "mine")!
    }
    const estimated = mine(null)
    const depth = estimated.depthByRun[2]!
    const safe = estimated.sureDepthByRun![2]!
    expect(safe).toBeLessThan(depth - 1)

    // Between the two, the saved depth is the safe one; below the safe depth it changes nothing.
    expect(mine(depth - 1)).toMatchObject({
      depthByRun: { 2: depth },
      sureDepthByRun: { 2: depth - 1 },
    })
    expect(mine(safe).sureDepthByRun?.[2]).toBe(safe)
    // At the estimate or past it, the whole depth is the player's own.
    expect(mine(depth).sureDepthByRun?.[2]).toBeNull()
  })

  it("offers to swap a kept team a generated one beats", () => {
    // Saved with one objective, the same units are generated scoring two.
    const inputs = withTeam({
      ...storedTeam(STRONG, null),
      objectiveIndexes: [0],
    })
    const evaluation = createPlanEvaluator(inputs, economy).evaluate([])
    const [swap] = teamSwaps(inputs, economy, NO_TEAM_ADJUSTMENTS, evaluation)
    expect(swap).toMatchObject({ laneId: "alpha", teamKey: "mine" })
    expect(swap!.gain).toBeGreaterThan(0)
    expect(swap!.replacements.map((team) => team.objectiveIndexes)).toEqual([
      [0, 3],
    ])
  })

  it("offers no swap for a kept team nothing beats", () => {
    const inputs = withTeam({
      ...storedTeam(STRONG, null),
      objectiveIndexes: [0, 3],
    })
    const evaluation = createPlanEvaluator(inputs, economy).evaluate([])
    expect(teamSwaps(inputs, economy, NO_TEAM_ADJUSTMENTS, evaluation)).toEqual(
      []
    )
  })
})

describe("coversObjectives", () => {
  it("needs a replacement covering every objective the kept team covers", () => {
    const kept = { objectiveIndexes: [0, 3] }
    expect(coversObjectives(kept, [{ objectiveIndexes: [0, 1, 3] }])).toBe(true)
    expect(
      coversObjectives(kept, [
        { objectiveIndexes: [1] },
        { objectiveIndexes: [0] },
      ])
    ).toBe(false)
    expect(coversObjectives(kept, [])).toBe(false)
  })
})

describe("projectedRosters", () => {
  it("counts an upgrade ready by an unannounced run's maybe date, past its earliest start", () => {
    const base = planInputs()
    const unit = base.roster[0]!
    const upgraded = { ...unit, rank: "Adamantine2" as const }
    const inputs = planInputs({
      runStarts: base.runStarts.map((start) =>
        start.run === 3
          ? {
              ...start,
              startMs: RUN_3_START_MS,
              guessMs: RUN_3_START_MS + 35 * DAY_MS,
            }
          : start
      ),
    })
    const rosters = projectedRosters(inputs, [
      {
        unitId: unit.unitId,
        step: { kind: "unlock", unit: upgraded },
        readyMs: RUN_3_START_MS + 7 * DAY_MS,
      },
    ])
    expect(rosters.get(3)!.get(unit.unitId)).toBe(upgraded)
    expect(rosters.get(2)!.get(unit.unitId)).toBe(unit)
  })
})

describe("objectivesAddedBySameUnits", () => {
  const kept = { memberUnitIds: ["a", "b"], objectiveIndexes: [2] }

  it("lists what a replacement with the same members covers beyond the kept team", () => {
    expect(
      objectivesAddedBySameUnits(kept, [
        { memberUnitIds: ["c", "d"], objectiveIndexes: [0] },
        { memberUnitIds: ["b", "a"], objectiveIndexes: [4, 2, 1] },
      ])
    ).toEqual([1, 4])
  })

  it("is empty when the swap brings other units or the same coverage", () => {
    expect(
      objectivesAddedBySameUnits(kept, [
        { memberUnitIds: ["a", "c"], objectiveIndexes: [1, 2] },
      ])
    ).toEqual([])
    expect(
      objectivesAddedBySameUnits(kept, [
        { memberUnitIds: ["a", "b"], objectiveIndexes: [2] },
      ])
    ).toEqual([])
  })
})

describe("upgrade recommendations", () => {
  const base = {
    alreadyPlanned: () => false,
    masterTotal: () => 0,
    hordeMultiplier: () => 1,
  }

  it("recommends steps that raise the ceiling, queued in order", () => {
    const inputs = planInputs()
    const result = recommendUpgradesNow({
      ...base,
      inputs,
      evaluator: createPlanEvaluator(inputs, economy),
      targetPoints: Number.POSITIVE_INFINITY,
      ...farmOneByOne((_, steps) => steps.length * 10),
      cap: 4,
    })
    expect(result.recommendations.length).toBeGreaterThan(0)
    expect(result.recommendations.length).toBeLessThanOrEqual(4)
    const ceilings = result.recommendations.map((entry) => entry.ceilingAfter)
    expect(ceilings).toEqual(ceilings.toSorted((a, b) => a - b))
    expect(result.final.ceiling).toBeGreaterThan(result.baseline.ceiling!)
    expect(result.recommendations.every((entry) => entry.firstRun === 3)).toBe(
      true
    )
    const ready = chosenFrom(
      result.recommendations,
      farmedTogether(
        result.recommendations,
        farmOneByOne((_, steps) => steps.length * 10).farmTogether,
        NOW_MS,
        [{ run: 3, startMs: RUN_3_START_MS }]
      )
    ).map((entry) => entry.readyMs)
    expect(ready).toEqual(result.recommendations.map((entry) => entry.readyMs))
  })

  it("ranks units up, adding the ascension a rank needs, never stars alone", () => {
    // The fixture roster is Epic Gold1: every rank above it needs Legendary first.
    const inputs = planInputs()
    const result = recommendUpgradesNow({
      ...base,
      inputs,
      evaluator: createPlanEvaluator(inputs, economy),
      targetPoints: Number.POSITIVE_INFINITY,
      ...farmOneByOne((_, steps) => steps.length * 10),
      cap: 4,
    })
    expect(result.recommendations.length).toBeGreaterThan(0)
    for (const { steps } of result.recommendations) {
      const ranks = steps.filter((step) => step.kind === "rank")
      expect(ranks.length).toBeGreaterThanOrEqual(1)
      expect(ranks.length).toBeLessThanOrEqual(3)
      const ascensions = steps.filter((step) => step.kind === "ascension")
      expect(ascensions.length).toBeLessThanOrEqual(1)
      expect(steps.at(-1)?.kind).toBe("rank")
    }
    const first = result.recommendations.find(
      (entry) => entry.steps[0]?.kind === "ascension"
    )
    expect(first?.steps[0]).toMatchObject({
      kind: "ascension",
      progression: "Legendary:RedThreeStars",
    })
  })

  it("starts with the seeds, whatever they gain, and searches on behind them", () => {
    const inputs = planInputs()
    const seeds = upgradeSeeds(
      inputs,
      [{ unitId: "bloodMephiston", rank: "Gold2" }],
      [],
      new Set()
    )
    const search = {
      ...base,
      inputs,
      evaluator: createPlanEvaluator(inputs, economy),
      targetPoints: Number.POSITIVE_INFINITY,
      ...farmOneByOne((_, steps) => steps.length * 10),
      cap: 4,
      seeds,
    }
    const { recommendations } = recommendUpgradesNow(search)
    expect(recommendations[0]).toMatchObject({
      unitId: "bloodMephiston",
      own: true,
      readyMs: NOW_MS + seeds[0]!.steps.length * 10 * DAY_MS,
    })
    expect(recommendations.length).toBeGreaterThan(1)
    expect(recommendations.slice(1).every((entry) => !entry.own)).toBe(true)
    expect(recommendations[1]!.readyMs).toBeGreaterThan(
      recommendations[0]!.readyMs
    )
    // The preview before adding it says what the list then shows.
    expect(previewUpgrade(search, [], seeds[0]!)).toMatchObject({
      gain: recommendations[0]!.gain,
      readyMs: recommendations[0]!.readyMs,
    })
  })

  it("keeps a seed that is ready too late, adding nothing, and drops one it cannot time", () => {
    const inputs = planInputs()
    const search = {
      ...base,
      inputs,
      evaluator: createPlanEvaluator(inputs, economy),
      targetPoints: Number.POSITIVE_INFINITY,
      cap: 1,
      seeds: upgradeSeeds(
        inputs,
        [{ unitId: "ultraCalgar", rank: "Gold2" }],
        [],
        new Set()
      ),
    }
    expect(
      recommendUpgradesNow({ ...search, ...farmOneByOne(() => 9999) })
        .recommendations
    ).toMatchObject([{ unitId: "ultraCalgar", gain: 0, firstRun: null }])
    expect(
      recommendUpgradesNow({ ...search, ...farmOneByOne(() => null) })
        .recommendations
    ).toEqual([])
  })

  it("farms a late seed last, so it takes no suggestion and no day from the rest", () => {
    const inputs = planInputs()
    const search = {
      ...base,
      inputs,
      evaluator: createPlanEvaluator(inputs, economy),
      targetPoints: Number.POSITIVE_INFINITY,
      ...farmOneByOne((unitId, steps) =>
        unitId === "bloodMephiston" ? 9999 : steps.length * 10
      ),
      cap: 4,
    }
    const seeds = upgradeSeeds(
      inputs,
      [{ unitId: "bloodMephiston", rank: "Gold2" }],
      [],
      new Set()
    )
    const without = recommendUpgradesNow(search)
    const { recommendations, final } = recommendUpgradesNow({
      ...search,
      seeds,
    })
    const last = recommendations.at(-1)
    expect(without.recommendations.length).toBeGreaterThan(0)
    expect(recommendations.slice(0, -1)).toEqual(without.recommendations)
    expect(last).toMatchObject({
      unitId: "bloodMephiston",
      own: true,
      gain: 0,
      firstRun: null,
      ceilingAfter: final.ceiling,
    })
    expect(last!.readyMs).toBeGreaterThan(NOW_MS + 9999 * DAY_MS)
    // One added after it is timed ahead of it too.
    const next = upgradeSeeds(
      inputs,
      [{ unitId: "ultraCalgar", rank: "Gold2" }],
      [],
      new Set()
    )[0]!
    expect(previewUpgrade(search, [last!], next)).toMatchObject({
      readyMs: NOW_MS + next.steps.length * 10 * DAY_MS,
    })
  })

  it("never suggests a unit left out", () => {
    const inputs = planInputs()
    const search = {
      ...base,
      inputs,
      evaluator: createPlanEvaluator(inputs, economy),
      targetPoints: Number.POSITIVE_INFINITY,
      ...farmOneByOne((_, steps) => steps.length * 10),
      cap: 4,
    }
    const unitId = recommendUpgradesNow(search).recommendations[0]!.unitId
    const { recommendations } = recommendUpgradesNow({
      ...search,
      skipped: new Set([unitId]),
    })
    expect(recommendations.length).toBeGreaterThan(0)
    expect(recommendations.map((entry) => entry.unitId)).not.toContain(unitId)
  })

  it("gives the same result run in slices as in one go", () => {
    const inputs = planInputs()
    const input = {
      ...base,
      inputs,
      targetPoints: Number.POSITIVE_INFINITY,
      ...farmOneByOne(
        (_: string, steps: readonly unknown[]) => steps.length * 10
      ),
      cap: 4,
    }
    const whole = recommendUpgradesNow({
      ...input,
      evaluator: createPlanEvaluator(inputs, economy),
    })
    // A clock where every step overruns its slice, and slices run on demand.
    let time = 0
    const queue: (() => void)[] = []
    const clock: SliceClock = {
      now: () => ++time,
      schedule: (work) => {
        queue.push(() => work(time))
        return () => undefined
      },
      scheduleIdle: (work) => {
        queue.push(() => work(time))
        return () => undefined
      },
    }
    let sliced: ReturnType<typeof recommendUpgradesNow> | null = null
    let slices = 0
    runSliced(
      recommendUpgrades({
        ...input,
        evaluator: createPlanEvaluator(inputs, economy),
      }),
      {
        clock,
        onYield: () => undefined,
        onDone: (value) => {
          sliced = value
        },
      }
    )
    while (queue.length > 0) {
      queue.shift()!()
      slices++
    }
    expect(slices).toBeGreaterThan(whole.recommendations.length)
    expect(sliced!.recommendations).toEqual(whole.recommendations)
    expect(sliced!.final.ceiling).toBe(whole.final.ceiling)
  })

  it("drops a step ready after the last run starts", () => {
    const inputs = planInputs()
    const days = Math.ceil((RUN_3_START_MS - NOW_MS) / DAY_MS) + 1
    const result = recommendUpgradesNow({
      ...base,
      inputs,
      evaluator: createPlanEvaluator(inputs, economy),
      targetPoints: Number.POSITIVE_INFINITY,
      ...farmOneByOne(() => days),
    })
    expect(result.recommendations).toEqual([])
    expect(result.stop).toMatchObject({
      kind: "exhausted",
      lastRun: 3,
      unestimatedUnits: 0,
      noGainUnits: 0,
    })
    expect(
      result.stop.kind === "exhausted" && result.stop.lateUnits
    ).toBeGreaterThan(0)
  })

  it("counts units left out because their farming time can't be estimated", () => {
    const inputs = planInputs()
    const result = recommendUpgradesNow({
      ...base,
      inputs,
      evaluator: createPlanEvaluator(inputs, economy),
      targetPoints: Number.POSITIVE_INFINITY,
      ...farmOneByOne(() => null),
    })
    expect(result.recommendations).toEqual([])
    expect(result.stop).toMatchObject({ kind: "exhausted", lateUnits: 0 })
    expect(
      result.stop.kind === "exhausted" && result.stop.unestimatedUnits
    ).toBeGreaterThan(0)
  })

  describe("how long the list gets", () => {
    const inputs = planInputs()
    const synced = createPlanEvaluator(inputs, economy).evaluate([])
    // Every upgrade adds 100 points, so only the time, the points or the cap can end the list.
    const search = (enoughPoints: number, days: number) =>
      recommendUpgradesNow({
        ...base,
        inputs,
        evaluator: {
          evaluate: (chosen) => ({ ...synced, ceiling: chosen.length * 100 }),
        },
        targetPoints: Number.POSITIVE_INFINITY,
        enoughPoints,
        ...farmOneByOne((_, steps) => steps.length * days),
      })

    it("goes past 12 upgrades while a step is out of reach and they fit before the run", () => {
      const result = search(1800, 1)
      expect(result.recommendations).toHaveLength(18)
      expect(result.stop).toEqual({ kind: "enough" })
      expect(result.recommendations.at(-1)!.readyMs).toBeLessThanOrEqual(
        RUN_3_START_MS
      )
    })

    it("ends at 12 upgrades when every step is within reach by then", () => {
      const result = search(500, 1)
      expect(result.recommendations).toHaveLength(ENOUGH_PLAN_UPGRADES)
      expect(result.stop).toEqual({ kind: "enough" })
    })

    it("ends where the time before the run does", () => {
      const days = (RUN_3_START_MS - NOW_MS) / DAY_MS
      const result = search(Number.POSITIVE_INFINITY, 8)
      expect(result.recommendations).toHaveLength(Math.floor(days / 8))
      expect(result.stop).toMatchObject({ kind: "exhausted", lastRun: 3 })
    })

    it("never lists more than the cap", () => {
      const result = search(Number.POSITIVE_INFINITY, 1)
      expect(result.recommendations).toHaveLength(MAX_PLAN_UPGRADES)
      expect(result.stop).toEqual({ kind: "cap", cap: MAX_PLAN_UPGRADES })
    })
  })

  it("aims for the first run still to start, and for a live run only when it is the last", () => {
    const { resolution } = planInputs()
    expect(defaultPlanRun(resolution)).toBe(3)
    expect(
      defaultPlanRun({
        kind: "known",
        endedRuns: 2,
        currentRun: 3,
        nextRun: null,
        nextStartMs: null,
      })
    ).toBe(3)
    expect(
      defaultPlanRun({
        kind: "known",
        endedRuns: 1,
        currentRun: null,
        nextRun: 2,
        nextStartMs: null,
      })
    ).toBe(2)
  })

  it("says it stopped at the cap", () => {
    const inputs = planInputs()
    const result = recommendUpgradesNow({
      ...base,
      inputs,
      evaluator: createPlanEvaluator(inputs, economy),
      targetPoints: Number.POSITIVE_INFINITY,
      ...farmOneByOne(() => 1),
      cap: 1,
    })
    expect(result.recommendations).toHaveLength(1)
    expect(result.stop).toEqual({ kind: "cap", cap: 1 })
  })

  it("drops steps ready after the horizon run starts as too late", () => {
    const inputs = planInputs()
    const result = recommendUpgradesNow({
      ...base,
      inputs,
      evaluator: createPlanEvaluator(inputs, economy, NO_TEAM_ADJUSTMENTS, 2),
      targetPoints: Number.POSITIVE_INFINITY,
      ...farmOneByOne(() => 1),
      horizon: 2,
    })
    expect(result.recommendations).toEqual([])
    expect(result.stop).toMatchObject({ kind: "exhausted", lastRun: 2 })
    expect(
      result.stop.kind === "exhausted" && result.stop.lateUnits
    ).toBeGreaterThan(0)
  })

  it("plans anyway past the last run, counting every step as done", () => {
    const inputs = planInputs()
    const days = Math.ceil((RUN_3_START_MS - NOW_MS) / DAY_MS) + 1
    const evaluator = createPlanEvaluator(inputs, economy)
    const result = recommendUpgradesNow({
      ...base,
      inputs,
      evaluator,
      targetPoints: Number.POSITIVE_INFINITY,
      ...farmOneByOne(() => days),
      anyway: true,
      cap: 2,
    })
    expect(result.recommendations).toHaveLength(2)
    const [first, second] = result.recommendations
    expect(first!.firstRun).toBeNull()
    expect(first!.readyMs).toBe(NOW_MS + days * DAY_MS)
    // Ready dates still queue one after another.
    expect(second!.readyMs).toBe(first!.readyMs + second!.farmingDays * DAY_MS)
    expect(result.final.ceiling).toBeGreaterThan(result.baseline.ceiling!)
    expect(result.stop).toEqual({ kind: "cap", cap: 2 })
  })

  it("times a round's winner with the chosen ones on one stock, and drops it when that is late", () => {
    const inputs = planInputs()
    const evaluator = createPlanEvaluator(inputs, economy)
    const input = {
      ...base,
      inputs,
      evaluator,
      targetPoints: Number.POSITIVE_INFINITY,
      farmingDays: () => 1,
    }
    const runDays = (RUN_3_START_MS - NOW_MS) / DAY_MS
    // The second upgrade needs what the first took: alone it is ready tomorrow, together never in
    // time.
    const result = recommendUpgradesNow({
      ...input,
      farmTogether: (parts) =>
        parts.map((_, index) => ({
          days: index === 0 ? 1 : runDays + 5,
          energy: 310,
          scarcest: { kind: "shards" as const, missing: 12 },
        })),
    })
    expect(result.recommendations).toHaveLength(1)
    expect(result.recommendations[0]).toMatchObject({
      readyMs: NOW_MS + DAY_MS,
      energy: 310,
      scarcest: { kind: "shards", missing: 12 },
    })
    expect(result.stop).toMatchObject({ kind: "exhausted" })
    expect(
      result.stop.kind === "exhausted" ? result.stop.lateUnits : 0
    ).toBeGreaterThan(0)
  })

  it("pauses between the late winners of one round, so the page can answer in between", () => {
    const inputs = planInputs()
    let timed = 0
    const search = recommendUpgrades({
      ...base,
      inputs,
      evaluator: createPlanEvaluator(inputs, economy),
      targetPoints: Number.POSITIVE_INFINITY,
      farmingDays: () => 1,
      farmTogether: (parts) => {
        timed += 1
        return parts.map(() => ({ days: 365, energy: 0, scarcest: null }))
      },
    })
    let mostInOneStep = 0
    for (;;) {
      const before = timed
      const { done } = search.next()
      mostInOneStep = Math.max(mostInOneStep, timed - before)
      if (done) break
    }
    expect(timed).toBeGreaterThan(1)
    expect(mostInOneStep).toBe(1)
  })

  it("moves an upgrade to an earlier run when fewer are farmed before it", () => {
    const upgrade = (unitId: string) =>
      ({ unitId, steps: [], firstRun: 3, days: 32 }) as unknown as Parameters<
        typeof farmedTogether
      >[0][number]
    const [farming] = farmedTogether(
      [upgrade("ultraTitus")],
      () => [{ days: 8, energy: 0, scarcest: null }],
      NOW_MS,
      [
        { run: 2, startMs: NOW_MS + 12 * DAY_MS },
        { run: 3, startMs: NOW_MS + 40 * DAY_MS },
      ]
    )
    expect(farming).toMatchObject({ days: 8, firstRun: 2 })
  })

  it("plans anyway past the horizon, grouping steps by the run they are ready for", () => {
    const inputs = planInputs()
    const result = recommendUpgradesNow({
      ...base,
      inputs,
      evaluator: createPlanEvaluator(inputs, economy, NO_TEAM_ADJUSTMENTS, 2),
      targetPoints: Number.POSITIVE_INFINITY,
      ...farmOneByOne(() => 1),
      horizon: 2,
      anyway: true,
      cap: 1,
    })
    expect(result.recommendations).toHaveLength(1)
    expect(result.recommendations[0]!.firstRun).toBe(3)
  })

  it("says when the last of a set of upgrades is ready", () => {
    expect(allReady([], NOW_MS)).toBeNull()
    expect(allReady([{ days: 7 }, { days: 3 }], NOW_MS)).toEqual({
      date: "2026-10-12",
      days: 7,
      all: true,
    })
    // An upgrade without a date is left out, and nothing is said while one is worked out.
    const orbs = { days: 9, undated: "needsOrbs" } as const
    expect(allReady([{ days: 3 }, orbs], NOW_MS)).toMatchObject({
      days: 3,
      all: false,
    })
    expect(allReady([orbs], NOW_MS)).toBeNull()
    expect(
      allReady([{ days: 3 }, { days: 9, undated: "pending" }], NOW_MS)
    ).toBeNull()
  })

  it("counts today as the first farming day, like the Goals page", () => {
    expect(doneByDate(0, NOW_MS)).toBe("2026-10-06")
    expect(doneByDate(1, NOW_MS)).toBe("2026-10-06")
    expect(doneByDate(2, NOW_MS + 15 * 60 * 60 * 1000)).toBe("2026-10-07")
  })

  it("has an upgrade done the day before the run ready for it, at any time of day", () => {
    const upgrade = {
      unitId: "ultraTitus",
      steps: [],
    } as unknown as Parameters<typeof farmedTogether>[0][number]
    const firstRun = (days: number) =>
      farmedTogether(
        [upgrade],
        () => [{ days, energy: 0, scarcest: null }],
        NOW_MS + 15 * 60 * 60 * 1000,
        [{ run: 3, startMs: NOW_MS + 10 * DAY_MS }]
      )[0]?.firstRun
    expect(firstRun(10)).toBe(3)
    expect(firstRun(11)).toBeNull()
  })

  it("stops planning anyway once the target is reached", () => {
    const inputs = planInputs()
    const evaluator = createPlanEvaluator(inputs, economy)
    const baseline = evaluator.evaluate([]).ceiling!
    const result = recommendUpgradesNow({
      ...base,
      inputs,
      evaluator,
      targetPoints: baseline + 1,
      ...farmOneByOne(() => 1),
      anyway: true,
    })
    expect(result.recommendations).toHaveLength(1)
    expect(result.stop).toEqual({ kind: "target" })
  })

  it("stops once the target is within the ceiling", () => {
    const inputs = planInputs()
    const result = recommendUpgradesNow({
      ...base,
      inputs,
      evaluator: createPlanEvaluator(inputs, economy),
      targetPoints: 0,
      ...farmOneByOne(() => 1),
    })
    expect(result.recommendations).toEqual([])
    expect(result.stop).toEqual({ kind: "target" })
  })
})

describe("targets and verdicts", () => {
  it("offers every step from Unlock when the unit is not owned", () => {
    const targets = stepTargets(planInputs(), economy)
    expect(targets.map((target) => target.step)[0]).toBe("unlock")
    expect(targets.every((target) => target.kind === "points")).toBe(true)
  })

  it("labels each step against the two ceilings", () => {
    const target = (points: number): StepTarget => ({
      step: "unlock",
      kind: "points",
      points,
    })
    expect(stepVerdict(target(5000), 6136, 10450)).toEqual({
      kind: "reachableNow",
      spare: 1136,
    })
    expect(stepVerdict(target(10000), 6136, 10450)).toEqual({
      kind: "needsUpgrades",
      short: 3864,
    })
    expect(stepVerdict(target(12000), 6136, 10450)).toEqual({
      kind: "tooAmbitious",
      short: 5864,
    })
    // 200 short of 10,650 with every upgrade is within 2%; 230 short of 10,680 is not.
    expect(stepVerdict(target(10_650), 6136, 10_450)).toEqual({
      kind: "close",
      short: 4514,
    })
    expect(stepVerdict(target(10_680), 6136, 10_450).kind).toBe("tooAmbitious")
    expect(
      bestStepWithinReach([
        { step: "fourStars", verdict: { kind: "needsUpgrades", short: 1 } },
        { step: "fiveStars", verdict: { kind: "needsUpgrades", short: 2 } },
        { step: "blueStar", verdict: { kind: "close", short: 3 } },
        { step: "mythic", verdict: { kind: "tooAmbitious", short: 4 } },
      ])
    ).toBe("fiveStars")
  })

  it("aims a target already reached at the next step", () => {
    const four = { step: "fourStars", kind: "points", points: 5000 } as const
    const five = { step: "fiveStars", kind: "points", points: 6000 } as const
    const blue = { step: "blueStar", kind: "points", points: 9000 } as const
    const targets = [four, five, blue]
    expect(stepBeyond(targets, four, 7000)).toBe(blue)
    expect(stepBeyond(targets, five, 5500)).toBeNull()
    expect(stepBeyond(targets, blue, 9500)).toBeNull()
    expect(
      stepBeyond([five, { step: "mythic", kind: "unreachable" }], five, 7000)
    ).toBeNull()
  })
})

describe("syncedDepthBelowPlan", () => {
  // Row 15 (Lysander): the wizard's "Gamma · No Bolter" read 14 of 18 with the ticked Snotflogga upgrade
  // while the event board, on the synced roster, said battle 14 was out of reach.
  const inputs = planInputs()
  const planLane = inputs.lanes[0]!
  const members = inputs.roster.slice(0, 5).map((unit) => unit.unitId)
  const synced = teamClearEstimate(
    members,
    planLane.battlePowers,
    new Map(inputs.roster.map((unit) => [unit.unitId as string, unit])),
    inputs.config
  )!.depth
  const team = (fields: Partial<DraftTeam>): DraftTeam => ({
    key: "alpha:test",
    laneId: "alpha",
    storedId: null,
    name: "",
    memberUnitIds: members,
    reserveUnitId: null,
    objectiveIndexes: [],
    depthByRun: {},
    edited: false,
    ...fields,
  })

  it("names the synced depth when the ticked upgrades deepen the team", () => {
    expect(synced).toBeGreaterThan(0)
    expect(
      syncedDepthBelowPlan(
        team({ depthByRun: { 2: synced, 3: synced + 1 } }),
        [2, 3],
        planLane,
        inputs
      )
    ).toBe(synced)
  })

  it("is null when the plan depth is the synced one or the user set the depth", () => {
    expect(
      syncedDepthBelowPlan(
        team({ depthByRun: { 2: synced, 3: synced } }),
        [2, 3],
        planLane,
        inputs
      )
    ).toBeNull()
    expect(
      syncedDepthBelowPlan(
        team({ depthByRun: { 2: synced + 2 }, depthOverride: synced + 2 }),
        [2],
        planLane,
        inputs
      )
    ).toBeNull()
  })
})

describe("storedTeamsCeiling (LE audit 4, N1)", () => {
  it("measures the wizard's base on the teams it stores, the figure the event page reads", () => {
    const inputs = planInputs()
    const evaluator = createPlanEvaluator(inputs, economy)
    const result = recommendUpgradesNow({
      alreadyPlanned: () => false,
      masterTotal: () => 0,
      hordeMultiplier: () => 1,
      inputs,
      evaluator,
      targetPoints: Number.POSITIVE_INFINITY,
      ...farmOneByOne((_, steps) => steps.length * 10),
      cap: 1,
    })
    const first = result.recommendations[0]
    expect(first).toBeDefined()
    const ticked = evaluator.evaluate(chosenFrom([first!], [first!]))

    // What the event page reads after Create: the ticked teams, stored, on the synced roster,
    // with no team generated (kept teams only, every lane already at its teams).
    const stored: LegendaryEventTeam[] = ticked.teams.map(
      (team, sortOrder) => ({
        id: `stored-${sortOrder}`,
        laneId: team.laneId,
        name: team.name,
        sortOrder,
        memberUnitIds: team.memberUnitIds,
        reserveUnitId: team.reserveUnitId,
        objectiveIndexes: team.objectiveIndexes,
        runDepths: [],
      })
    )
    const storedInputs = { ...inputs, plan: { ...inputs.plan, teams: stored } }
    const eventPage = storedTeamsCeiling(
      storedInputs,
      economy,
      storedInputs.lanes.flatMap((lane) =>
        storedDrafts(storedInputs, lane, stored)
      ),
      undefined
    )
    const base = storedTeamsCeiling(inputs, economy, ticked.teams, undefined)
    expect(base).toBe(eventPage)
    // The base never counts a team the plan doesn't store, so it is at most the ticked ceiling and
    // the first row's "+N" (ticked − base) is what the event page's Upgrade impact adds.
    expect(base).not.toBeNull()
    expect(ticked.ceiling!).toBeGreaterThanOrEqual(base!)
  })

  it("equals the synced ceiling while nothing is ticked", () => {
    const inputs = planInputs()
    const evaluator = createPlanEvaluator(inputs, economy)
    const synced = evaluator.evaluate([])
    expect(storedTeamsCeiling(inputs, economy, synced.teams, undefined)).toBe(
      synced.ceiling
    )
  })
})
