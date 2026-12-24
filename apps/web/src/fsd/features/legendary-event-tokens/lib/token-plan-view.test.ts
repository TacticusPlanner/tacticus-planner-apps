import { describe, expect, it } from "vitest"

import { mark } from "./token-plan.fixtures"
import {
  buildTokenPlanView,
  missionsNextToken,
  nextTokenCardState,
  tokenClearBand,
  upNextTokens,
  tokenRisk,
} from "./token-plan-view"
import type { TokenPlanReady, TokenPlanViewInput } from "./token-plan-view"
import type {
  LegendaryEventLaneRecord,
  LegendaryEventProgress,
} from "@/entities/legendary-event"
import {
  UTHAR_RUN_STARTS,
  betweenRunsInput,
  inRun,
  utharShortTeam,
  workedPlan,
  workedTeams,
  workedViewInput,
} from "./token-plan-view.fixtures"

const ready = (view: ReturnType<typeof buildTokenPlanView>) => {
  expect(view.kind).toBe("ready")
  return view as TokenPlanReady
}

describe("buildTokenPlanView", () => {
  it("plans the next run when a what-if spends more tokens than this run has left", () => {
    const input = workedViewInput()
    const progress = input.progress as LegendaryEventProgress
    // Run 2 supplies 32 more tokens; the ticked battles take 40.
    const view = ready(
      buildTokenPlanView({
        ...input,
        progress: {
          ...progress,
          currentEventTokens: { ...progress.currentEventTokens!, current: -37 },
        },
      })
    )

    expect(
      view.byRun?.sections.map(({ run, start, count }) => [run, start, count])
    ).toEqual([
      [2, 0, 0],
      [3, 0, view.plan.tokens.length],
    ])
  })

  it("plans the worked Uthar example with its next token, lanes and forecast", () => {
    const view = ready(buildTokenPlanView(workedViewInput()))

    expect(
      view.plan.tokens.map((token) => [
        token.teamId,
        token.battleIndex,
        token.points,
      ])
    ).toEqual([
      ["melee", 2, 240],
      ["melee", 3, 248],
      ["melee", 4, 252],
      ["five", 5, 191],
      ["melee", 1, 140],
      ["melee", 0, 65],
    ])
    expect(view.plan.totalPoints).toBe(1136)
    // Safe first: Five's battle 6 is past its safe depth (5), so it is the run's last token.
    expect(
      view.safeFirstOrder?.tokens.map((token) => [
        token.teamId,
        token.battleIndex,
        token.runningPoints,
      ])
    ).toEqual([
      ["melee", 2, 5240],
      ["melee", 3, 5488],
      ["melee", 4, 5740],
      ["melee", 1, 5880],
      ["melee", 0, 5945],
      ["five", 5, 6136],
    ])
    expect(view.safeFirstOrder?.next).toMatchObject({
      index: 0,
      reason: "mostPoints",
    })
    expect(view.next).toMatchObject({
      index: 0,
      reason: "mostPoints",
      token: { teamId: "melee", battleIndex: 2 },
    })
    expect(view.empty).toBeNull()
    expect(view.membersByTeam.get("melee")).toEqual([
      "ultraCalgar",
      "ultraTitus",
      "ultraApothecary",
    ])
    expect(view.depthByTeam.get("melee")).toEqual({
      depth: 5,
      estimated: false,
      total: 18,
      sureDepth: null,
    })
    expect(view.depthByTeam.get("five")).toEqual({
      depth: 6,
      estimated: true,
      total: 18,
      sureDepth: 5,
    })
    expect(view.fullClear).toEqual([
      {
        laneId: "alpha",
        figure: { kind: "uncovered", objectiveIndexes: [1, 2, 4] },
      },
    ])
    expect(view.forecast?.runs.at(-1)).toMatchObject({
      run: 3,
      endingPoints: 6136,
      shardsMissing: 75,
    })
    expect(view.leftover).toEqual({ tokens: 94, laneId: "alpha" })
    expect(view.runEnd).toBe(view.byRun!.sections[0]!.count)
    expect(view.upcoming).toBeNull()
    expect(nextTokenCardState(view)).toBe("token")
  })

  it("never puts the safe depth below the battles the team's objectives already cleared (LE audit 4, R8)", () => {
    const lowSure = (memberUnitIds: readonly string[]) =>
      memberUnitIds.length === 5
        ? { depth: 6, sureDepth: 1, stretchDepth: 7 }
        : null
    const base = workedViewInput()
    const encounter = {
      objectivesCleared: [0, 1],
      highScore: 31,
      encounterPoints: 31,
    }
    const view = ready(
      buildTokenPlanView(
        workedViewInput({
          // Five's objective (id 1) cleared in battles 1–3, the 4th not played yet.
          progress: {
            ...(base.progress as LegendaryEventProgress),
            alpha: {
              encounters: [encounter, encounter, encounter],
            } as unknown as LegendaryEventLaneRecord,
          },
          estimates: {
            kind: "ready",
            byLane: {
              alpha: { team: lowSure },
              beta: { team: () => null },
              gamma: { team: () => null },
            },
          },
        })
      )
    )

    expect(view.depthByTeam.get("five")).toMatchObject({
      depth: 6,
      estimated: true,
      sureDepth: 3,
    })
    // Battle 3, already beaten, reads safe; battle 4 is the first above the safe depth.
    expect(tokenClearBand(view.depthByTeam.get("five"), 2)).toBe("sure")
    expect(tokenClearBand(view.depthByTeam.get("five"), 3)).toBe("likely")
  })

  it("steers the plan with the plan's marks", () => {
    const view = ready(
      buildTokenPlanView(
        workedViewInput({
          plan: {
            enabled: true,
            status: "success",
            data: workedPlan(workedTeams, {
              annotations: [mark(2, 4, "maybeClear")],
            }),
          },
        })
      )
    )

    // Token 1 is flagged and tokens 2–4 need battle 3 won first.
    expect(view.next).toMatchObject({
      index: 4,
      reason: "mostPointsPlayableNow",
      token: { battleIndex: 1, points: 140 },
    })
    // Safe first moves the flagged token and the battles it opens to the end of the run.
    expect(view.safeFirstOrder?.next).toMatchObject({
      index: 0,
      reason: "mostPointsPlayableNow",
      token: { battleIndex: 1, points: 140 },
    })
  })

  it("plays safe clears before a likely clear worth more points in Safe first order", () => {
    // Alpha battles 1 to 5 are won with Ultramarines; Five's battle 6 (+191) is past its safe
    // depth of 5, Melee's own objective on battles 1 to 5 (+65 each) is a manual depth.
    const base = workedViewInput()
    const won = [29, 31, 35, 39, 41].map((points) => ({
      objectivesCleared: [0, 1],
      highScore: points,
      encounterPoints: points,
    }))
    const view = ready(
      buildTokenPlanView({
        ...base,
        progress: {
          ...(base.progress as LegendaryEventProgress),
          alpha: { encounters: won } as unknown as LegendaryEventLaneRecord,
        },
      })
    )

    // The points order plays Five's +191 first.
    expect(view.next).toMatchObject({
      index: 0,
      reason: "mostPoints",
      token: { teamId: "five", battleIndex: 5 },
    })
    expect(
      view.safeFirstOrder?.tokens.map((token) => [
        token.teamId,
        token.battleIndex,
      ])
    ).toEqual([
      ["melee", 0],
      ["melee", 1],
      ["melee", 2],
      ["melee", 3],
      ["melee", 4],
      ["five", 5],
    ])
    expect(view.safeFirstOrder?.next).toMatchObject({
      index: 0,
      reason: "safeFirst",
      token: { teamId: "melee", battleIndex: 0, points: 65 },
    })
    expect(view.plan.totalPoints).toBe(5 * 65 + 191)
  })

  describe("Safe first order in the plan wizard", () => {
    // The wizard's draft: every team has a depth per run, and its estimates are per run too.
    const perRun = (
      sureDepthsByRun?: TokenPlanViewInput["sureDepthsByRun"]
    ) => {
      const [five, melee] = workedTeams
      const depth = (run: 2 | 3, clears: number) => ({
        run,
        expectedBattleClears: clears,
        expectedBattleClearsSource: "estimate" as const,
        recordedAt: "",
      })
      return ready(
        buildTokenPlanView(
          workedViewInput({
            estimates: { kind: "hidden" },
            perRunDepths: true,
            sureDepthsByRun,
            plan: {
              enabled: true,
              status: "success",
              data: workedPlan([
                { ...five!, runDepths: [depth(2, 6), depth(3, 8)] },
                { ...melee!, runDepths: [depth(2, 5), depth(3, 5)] },
              ]),
            },
          })
        )
      )
    }
    const played = (tokens: TokenPlanReady["plan"]["tokens"] | undefined) =>
      tokens?.map((token) => `${token.teamId} ${token.battleIndex + 1}`)

    it("reads each token's risk from its own run's estimate", () => {
      const view = perRun(
        new Map([
          ["five", { 2: 5, 3: 7 }],
          ["melee", { 2: 5, 3: 5 }],
        ])
      )

      const [run2, run3] = view.byRun!.sections
      const safe = view.safeFirstOrder!.tokens
      // Run 2: Five's battle 6 is past its safe depth (5) there, so it is that run's last token.
      expect(played(safe.slice(0, run2!.count))?.at(-1)).toBe("five 6")
      expect(played(view.plan.tokens.slice(0, run2!.count))?.at(-1)).not.toBe(
        "five 6"
      )
      // Run 3: battle 7 is safe by then, battle 8 is not.
      expect(played(safe.slice(run3!.start))).toEqual(["five 7", "five 8"])
      // The same tokens and points, in the same supply slots.
      expect(safe.map((token) => token.slot)).toEqual(
        view.plan.tokens.map((token) => token.slot)
      )
      expect(safe.at(-1)?.runningPoints).toBe(
        view.plan.tokens.at(-1)?.runningPoints
      )
    })

    it("counts a depth set by hand as safe", () => {
      const view = perRun(new Map([["five", { 2: null, 3: null }]]))

      expect(played(view.safeFirstOrder?.tokens)).toEqual(
        played(view.plan.tokens)
      )
    })

    it("is not built without the runs' safe depths", () => {
      expect(perRun().safeFirstOrder).toBeNull()
    })
  })

  it("names run 3 as next for Uthar between runs, with runs 1 and 2 Done", () => {
    const view = ready(buildTokenPlanView(betweenRunsInput(UTHAR_RUN_STARTS)))

    expect(view.upcoming).toEqual({ run: 3 })
    expect(
      view.forecast?.runs.map((run) => [run.run, run.state, run.supply.total])
    ).toEqual([
      [1, "done", 0],
      [2, "done", 0],
      [3, "next", 68],
    ])
  })

  it("reads depths for the next run between runs", () => {
    // Melee's depth is stored for run 2 only; between runs on Uthar the depth run is 3.
    const view = ready(
      buildTokenPlanView(
        betweenRunsInput(UTHAR_RUN_STARTS, { estimates: { kind: "hidden" } })
      )
    )

    expect(view.empty).toMatchObject({ kind: "noDepth" })
  })

  it("names no run while the run is unknown, with one Next block", () => {
    const view = ready(buildTokenPlanView(betweenRunsInput([])))

    expect(view.upcoming).toEqual({ run: null })
    expect(view.forecast?.runs).toHaveLength(1)
    expect(view.forecast?.runs[0]).toMatchObject({
      state: "next",
      supply: { unknownRun: true, total: 68 },
      // Depths read for run 1 (Melee's run-2 depth does not apply): Five's 811 points to 5,811,
      // milestone 13 (+85) leaves 205 currency, short of chest 11 (260); no stored inputs count.
      endingPoints: 5811,
      missionCurrency: 0,
      bundleCurrency: 0,
      chestsClaimed: 10,
    })
  })

  it("is hidden once every run has ended", () => {
    expect(
      buildTokenPlanView(
        betweenRunsInput([
          "2026-03-08T00:00:00Z",
          "2026-06-07T00:00:00Z",
          "2026-09-06T00:00:00Z",
        ])
      ).kind
    ).toBe("hidden")
  })

  it("starts the forecast's steps from the owned unit's next step", () => {
    const view = ready(
      buildTokenPlanView(
        betweenRunsInput(UTHAR_RUN_STARTS, {
          eventUnit: { progressionIndex: "Legendary:RedThreeStars" },
        })
      )
    )

    // Counted from 4 stars (120, then 5 stars at 300, blue star at 500), not from Unlock (400).
    const run3 = view.forecast?.runs.at(-1)
    expect(run3?.stepsReached).toContain("fiveStars")
    expect(run3?.next).toMatchObject({ step: "blueStar", threshold: 500 })
  })

  it.each([
    [
      "archived",
      workedViewInput({ lifecycle: { state: "archived" } }),
      "hidden",
    ],
    [
      "signed out",
      workedViewInput({
        plan: { enabled: false, status: "pending", data: undefined },
      }),
      "hidden",
    ],
    ["failed progress", workedViewInput({ progress: "error" }), "unavailable"],
    [
      "failed plan",
      workedViewInput({
        plan: { enabled: true, status: "error", data: undefined },
      }),
      "planError",
    ],
    ["loading progress", workedViewInput({ progress: "loading" }), "loading"],
    [
      "loading plan",
      workedViewInput({
        plan: { enabled: true, status: "pending", data: undefined },
      }),
      "loading",
    ],
    [
      "pending estimates",
      workedViewInput({ estimates: { kind: "pending" } }),
      "loading",
    ],
  ] as const)("is %s → %s", (_name, input, kind) => {
    expect(buildTokenPlanView(input).kind).toBe(kind)
  })

  it("names the first lane with points left without teams", () => {
    const view = ready(
      buildTokenPlanView(
        workedViewInput({
          plan: { enabled: true, status: "success", data: workedPlan([]) },
        })
      )
    )

    expect(view.empty).toEqual({ kind: "noTeams", laneId: "alpha" })
    expect(nextTokenCardState(view)).toBe("noTeams")
  })

  it("ignores an incomplete team: a lane holding only one reads as having no team", () => {
    const view = ready(
      buildTokenPlanView(
        workedViewInput({
          plan: {
            enabled: true,
            status: "success",
            data: workedPlan([utharShortTeam]),
          },
        })
      )
    )

    expect(view.plan.tokens).toEqual([])
    expect(view.empty).toEqual({ kind: "noTeams", laneId: "alpha" })
    expect(view.membersByTeam.has("short")).toBe(false)
    expect(view.fullClear).toEqual([])
  })

  it("never names an incomplete team as needing a depth", () => {
    const view = ready(
      buildTokenPlanView(
        workedViewInput({
          estimates: { kind: "hidden" },
          resolution: inRun(1),
          plan: {
            enabled: true,
            status: "success",
            data: workedPlan([
              { ...utharShortTeam, sortOrder: 0 },
              ...workedTeams.map((team) => ({
                ...team,
                sortOrder: team.sortOrder + 1,
              })),
            ]),
          },
        })
      )
    )

    expect(view.empty).toEqual(
      expect.objectContaining({ kind: "noDepth", teamId: "five" })
    )
  })

  it("names the first team without a depth when none has one", () => {
    const view = ready(
      buildTokenPlanView(
        workedViewInput({ estimates: { kind: "hidden" }, resolution: inRun(1) })
      )
    )

    expect(view.empty).toEqual({
      kind: "noDepth",
      laneId: "alpha",
      teamId: "five",
      teamName: "Five",
    })
  })

  it("names the lane with the most points left when the teams have nothing left", () => {
    const shallow = workedTeams.map((team) => ({
      ...team,
      objectiveIndexes: [],
      runDepths: [
        {
          run: 2 as const,
          expectedBattleClears: 1,
          expectedBattleClearsSource: "manual" as const,
          recordedAt: "2026-10-15T00:00:00Z",
        },
      ],
    }))
    const view = ready(
      buildTokenPlanView(
        workedViewInput({
          plan: { enabled: true, status: "success", data: workedPlan(shallow) },
          estimates: { kind: "hidden" },
        })
      )
    )

    expect(view.empty?.kind).toBe("nothingLeft")
    const most = Math.max(
      ...view.plan.lanes.map((lane) => lane.pointsLeftAfterPlan)
    )
    expect(view.empty).toMatchObject({ points: most })
  })

  describe("bonus attempts", () => {
    // No objectives and depth 1: battles 2 and 3 (open in sync) are past both teams.
    const shallowTeams = workedTeams.map((team) => ({
      ...team,
      objectiveIndexes: [],
      runDepths: [
        {
          run: 2 as const,
          expectedBattleClears: 1,
          expectedBattleClearsSource: "manual" as const,
          recordedAt: "2026-10-15T00:00:00Z",
        },
      ],
    }))
    const shallowInput = (overrides: Partial<TokenPlanViewInput> = {}) =>
      workedViewInput({
        plan: {
          enabled: true,
          status: "success",
          data: workedPlan(shallowTeams),
        },
        ...overrides,
      })

    it("lists the battles past the teams' depths once the plan runs out", () => {
      const view = ready(buildTokenPlanView(shallowInput()))

      expect(view.empty?.kind).toBe("nothingLeft")
      expect(view.bonus?.spareTokens).toBeGreaterThan(0)
      // Alpha battle 3 is open (battle 2 won in sync); one attempt per battle.
      const battles = view.bonus?.attempts.map((attempt) => [
        attempt.laneId,
        attempt.battleIndex,
      ])
      expect(battles).toContainEqual(["alpha", 2])
      expect(new Set(battles?.map(String)).size).toBe(battles?.length)
    })

    it("reads each attempt's chance from the lane's estimator", () => {
      const view = ready(
        buildTokenPlanView(
          shallowInput({
            estimates: {
              kind: "ready",
              byLane: {
                alpha: {
                  team: () => ({ depth: 1, sureDepth: 1, stretchDepth: 2 }),
                  chance: (members, battleIndex) =>
                    members.length === 3 && battleIndex === 2 ? 0.4 : 0.1,
                },
                beta: { team: () => null },
                gamma: { team: () => null },
              },
            },
          })
        )
      )

      expect(
        view.bonus?.attempts.find((attempt) => attempt.battleIndex === 2)
      ).toMatchObject({ teamId: "melee", chance: 0.4 })
    })

    it("skips a team's missed battle and offers the next team", () => {
      const view = ready(
        buildTokenPlanView(
          shallowInput({
            bonusMisses: new Map([
              ["five", 1],
              ["melee", 1],
            ]),
          })
        )
      )

      expect(view.empty?.kind).toBe("nothingLeft")
      expect(view.bonus).toBeNull()
    })

    it("offers none while the plan still has tokens", () => {
      expect(ready(buildTokenPlanView(workedViewInput())).bonus).toBeNull()
    })
  })

  it("has no forecast without the event's reward ladder", () => {
    const base = workedViewInput()
    const view = ready(
      buildTokenPlanView({
        ...base,
        event: { ...base.event, rewards: undefined },
      })
    )

    expect(view.forecast).toBeNull()
    expect(view.plan.tokens).toHaveLength(6)
  })
})

describe("upNextTokens", () => {
  const plan = { tokens: ["a", "b", "c", "d", "e", "f", "g"] }

  it("lists up to five tokens after the next one, not the ones it skipped", () => {
    expect(
      upNextTokens(plan, { index: 2 }).map((entry) => entry.index)
    ).toEqual([3, 4, 5, 6])
    expect(
      upNextTokens(plan, { index: 0 }).map((entry) => entry.token)
    ).toEqual(["b", "c", "d", "e", "f"])
  })

  it("starts at the first token without a next one", () => {
    expect(upNextTokens(plan, null, 2).map((entry) => entry.index)).toEqual([
      0, 1,
    ])
  })

  it("lists only the tokens left when fewer than five follow the next one", () => {
    expect(
      upNextTokens(plan, { index: 5 }).map((entry) => entry.index)
    ).toEqual([6])
    expect(upNextTokens(plan, { index: 6 })).toEqual([])
  })

  it("lists nothing for an empty plan", () => {
    expect(upNextTokens({ tokens: [] }, null)).toEqual([])
  })

  it("stops at the tokens the current run still has", () => {
    // One token left this run: the next one is it, so nothing is up next.
    expect(upNextTokens(plan, { index: 0 }, undefined, 1)).toEqual([])
    expect(
      upNextTokens(plan, { index: 0 }, undefined, 3).map((entry) => entry.index)
    ).toEqual([1, 2])
  })
})

describe("missionsNextToken", () => {
  const view = ready(buildTokenPlanView(workedViewInput()))
  const first = { ...view.plan.tokens[0]!, maybe: false, playableNow: true }
  // Another lane's battle, so nothing earlier in the order blocks it.
  const second = {
    ...first,
    laneId: first.laneId === "alpha" ? ("beta" as const) : ("alpha" as const),
  }
  const ref = {
    track: "regular" as const,
    mission: {
      index: 1,
      kind: "defeatFaction",
      count: 30,
      faction: "Necrons",
      alliance: null,
      damageType: null,
      trait: null,
      text: "Defeat 30 Necrons",
    },
  }
  const step = (gained: number) => ({
    ref,
    total: gained,
    gained,
    needed: 30,
    completes: false,
    estimate: false,
  })
  const order = (tokens: (typeof view.plan.tokens)[number][]) => ({
    missionOrder: {
      tokens,
      markers: [],
      runs: [],
      steps: [[step(10)], [step(4)]],
      nextProgress: [{ ref, amount: 12, estimate: false }],
    },
  })

  it("reads the first token's gains from the order's steps", () => {
    expect(missionsNextToken(order([first, second]))).toMatchObject({
      index: 0,
      gains: [{ ref, amount: 10, completes: false }],
    })
  })

  it("reads a later token's gains from the current missions once earlier tokens are skipped", () => {
    // The step after a skipped Maybe token assumes it was played, so it would undercount.
    const skipped = { ...first, maybe: true }
    expect(missionsNextToken(order([skipped, second]))).toMatchObject({
      index: 1,
      gains: [{ ref, amount: 12, completes: false }],
    })
  })
})

describe("tokenRisk", () => {
  const estimated = { depth: 6, estimated: true, total: 18, sureDepth: 4 }

  it("counts headroom to the sure depth within it, to the depth past it", () => {
    expect(tokenRisk(estimated, 1)).toEqual({ band: 0, headroom: 2 })
    expect(tokenRisk(estimated, 4)).toEqual({ band: 1, headroom: 1 })
    expect(
      tokenRisk({ ...estimated, estimated: false, sureDepth: null }, 1)
    ).toEqual({ band: 0, headroom: 4 })
    expect(tokenRisk({ ...estimated, depth: null }, 1)).toBeNull()
  })
})

describe("tokenClearBand", () => {
  const estimated = { depth: 6, estimated: true, total: 18, sureDepth: 4 }

  it("is sure within the sure depth and likely past it", () => {
    expect(tokenClearBand(estimated, 3)).toBe("sure")
    expect(tokenClearBand(estimated, 4)).toBe("likely")
    expect(tokenClearBand(estimated, 5)).toBe("likely")
  })

  it("has no band for a manual depth or an estimate without bands", () => {
    expect(
      tokenClearBand({ ...estimated, estimated: false, sureDepth: null }, 2)
    ).toBeNull()
    expect(tokenClearBand({ ...estimated, sureDepth: null }, 2)).toBeNull()
    expect(tokenClearBand(undefined, 2)).toBeNull()
  })
})
