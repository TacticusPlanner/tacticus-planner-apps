import { describe, expect, it } from "vitest"

import { buildLanePointsModel } from "@/entities/legendary-event"
import type {
  LegendaryEvent,
  LegendaryEventProgress,
} from "@/entities/legendary-event"
import {
  lysanderAlphaProgressRecord,
  lysanderEvent,
} from "@/test/fixtures/legendary-events"

import { required } from "@/shared/lib"

import {
  NO_WHAT_IF_CELLS,
  applyWhatIf,
  toggleWhatIfCell,
  whatIfCellKey,
} from "./what-if"

const event = lysanderEvent as unknown as LegendaryEvent
const alpha = buildLanePointsModel(event.alpha)

const progress = (
  overrides: Partial<LegendaryEventProgress> = {}
): LegendaryEventProgress =>
  ({
    id: event.id,
    alpha: lysanderAlphaProgressRecord,
    beta: { encounters: [] },
    gamma: null,
    currentPoints: 1000,
    currentCurrency: 50,
    currentShards: 0,
    currentClaimedChestIndex: 0,
    currentEventRun: 1,
    currentEventTokens: {
      current: 5,
      max: 12,
      nextTokenInSeconds: 600,
      regenDelayInSeconds: 10_800,
    },
    hasUsedAdForExtraTokenToday: false,
    extraCurrencyPerPayout: 15,
    ...overrides,
  }) as LegendaryEventProgress

const tick = (...cells: [string, number, number][]) =>
  new Set(
    cells.map(([lane, battle, objective]) =>
      whatIfCellKey(lane as "alpha" | "beta", battle, objective)
    )
  )

describe("toggleWhatIfCell", () => {
  it("ticks defeat-all with an objective of a battle not won, and unticks them together", () => {
    const ticked = toggleWhatIfCell(NO_WHAT_IF_CELLS, "beta", 0, 2, false)

    expect([...ticked].toSorted((a, b) => a.localeCompare(b))).toEqual([
      "beta:0:0",
      "beta:0:2",
    ])
    expect([...toggleWhatIfCell(ticked, "beta", 0, 0, false)]).toEqual([])
    expect([...toggleWhatIfCell(ticked, "beta", 0, 2, false)]).toEqual([
      "beta:0:0",
    ])
  })

  it("ticks only the objective on a battle won in sync", () => {
    expect([
      ...toggleWhatIfCell(NO_WHAT_IF_CELLS, "alpha", 0, 1, true),
    ]).toEqual(["alpha:0:1"])
  })
})

describe("applyWhatIf (REQ-252)", () => {
  it("plays a ticked new battle at full kill and high scores, spends a token and pays milestones", () => {
    const battle = required(alpha.battles[13], "battle 14")
    const outcome = applyWhatIf(event, progress(), tick(["alpha", 13, 0]))

    const points = battle.battlePoints * 2 + battle.defeatAllPoints
    expect(outcome).toMatchObject({ battles: 1, points })
    expect(outcome?.progress.currentPoints).toBe(1000 + points)
    expect(outcome?.progress.currentEventTokens?.current).toBe(4)
    const payouts = event.rewards.pointsMilestones
      .filter(
        (entry) =>
          entry.cumulativePoints > 1000 &&
          entry.cumulativePoints <= 1000 + points
      )
      .reduce((sum, entry) => sum + entry.engramPayout + 15, 0)
    expect(outcome?.progress.currentCurrency).toBe(50 + payouts)
    expect(outcome?.progress.alpha?.encounters[13]?.objectivesCleared).toEqual([
      0,
    ])
  })

  it("adds only the objective's score when a won battle is replayed for it", () => {
    const outcome = applyWhatIf(event, progress(), tick(["alpha", 0, 1]))

    expect(outcome).toMatchObject({
      battles: 1,
      points: required(alpha.battles[0], "battle 1").objectiveScores[0],
    })
  })

  it("counts one token per ticked battle and ignores ticks a sync already cleared", () => {
    const outcome = applyWhatIf(
      event,
      progress(),
      tick(["alpha", 0, 2], ["beta", 0, 0], ["beta", 0, 3], ["beta", 2, 0])
    )

    // alpha battle 1's Suppressive Fire is already cleared: only beta's two battles play.
    expect(outcome?.battles).toBe(2)
    expect(outcome?.progress.beta?.encounters).toHaveLength(3)
    expect(outcome?.progress.beta?.encounters[1]?.objectivesCleared).toEqual([])
  })

  it("is null without ticks, a synced entry or a battle left to play", () => {
    expect(applyWhatIf(event, progress(), NO_WHAT_IF_CELLS)).toBeNull()
    expect(applyWhatIf(event, undefined, tick(["beta", 0, 0]))).toBeNull()
    expect(applyWhatIf(event, progress(), tick(["alpha", 0, 2]))).toBeNull()
  })
})
