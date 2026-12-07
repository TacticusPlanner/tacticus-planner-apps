import { describe, expect, it } from "vitest"

import type {
  LegendaryEventProgress,
  LegendaryEventRosterUnit,
  LegendaryEventTeam,
} from "@/entities/legendary-event"
import {
  lysanderAlphaProgressRecord,
  lysanderEvent,
} from "@/test/fixtures/legendary-events"

import { buildProgressGridViewModel } from "../legendary-event-page.view-model"
import { buildShareImage, hasShareImageContent } from "./share-image.view-model"
import type { ShareTeamsSource } from "./share-image.view-model"

// Alpha battles 1–13 synced, none complete; battle 2 made complete so it sits between open ones.
const alphaEncounters = lysanderAlphaProgressRecord.encounters.map(
  (encounter, index) =>
    index === 1
      ? { ...encounter, objectivesCleared: [0, 1, 2, 3, 4, 5] }
      : encounter
)
const progress = {
  id: lysanderEvent.id,
  alpha: { encounters: alphaEncounters },
  beta: { encounters: [] },
  gamma: null,
} as unknown as LegendaryEventProgress

const progressByLane = () => {
  const grid = buildProgressGridViewModel(lysanderEvent, progress)
  if (grid.kind !== "ready") throw new Error("expected ready")
  return grid.lanes
}

const team = (
  overrides: Partial<LegendaryEventTeam> & Pick<LegendaryEventTeam, "id">
): LegendaryEventTeam => ({
  laneId: "alpha",
  name: "",
  sortOrder: 0,
  memberUnitIds: ["unitA", "unitB", "unitC"],
  reserveUnitId: null,
  objectiveIndexes: [0],
  runDepths: [],
  ...overrides,
})

const roster = [
  {
    unitId: "unitA",
    rank: "Gold1",
    progressionIndex: "Legendary:RedFiveStars",
    abilities: [
      { abilityId: "active", level: 40 },
      { abilityId: "passive", level: 35 },
    ],
  },
  { unitId: "unitB", rank: "Silver2", progressionIndex: "Epic:RedOneStar" },
] as unknown as LegendaryEventRosterUnit[]

const source = (
  teams: LegendaryEventTeam[],
  overrides: Partial<ShareTeamsSource> = {}
): ShareTeamsSource => ({
  plan: { teams },
  roster,
  run: 2,
  nameOf: (entry, laneTeams) =>
    entry.name || `Team ${laneTeams.indexOf(entry) + 1}`,
  ...overrides,
})

describe("buildShareImage", () => {
  it("keeps every battle in battle order, cleared ones in place", () => {
    const share = buildShareImage({
      progressByLane: progressByLane(),
      teams: undefined,
    })

    const alpha = share.lanes[0]
    expect(alpha?.laneId).toBe("alpha")
    const battles = alpha?.progress?.battles ?? []
    expect(battles.map((battle) => battle.index)).toEqual(
      lysanderEvent.alpha.battleIds.map((_, index) => index)
    )
    expect(battles[1]?.complete).toBe(true)
    expect(battles[0]?.complete).toBe(false)
    expect(alpha?.progress?.completeBattles).toBe(1)
  })

  it("leaves out lanes without a synced record and sums the rest", () => {
    const lanes = progressByLane()
    const share = buildShareImage({ progressByLane: lanes, teams: undefined })

    // Beta synced with no encounters still counts; Gamma is null in sync.
    expect(share.lanes.map((lane) => lane.progress !== null)).toEqual([
      true,
      true,
      false,
    ])
    expect(share.pointsEarned).toBe(
      lanes.alpha.pointsEarned + lanes.beta.pointsEarned
    )
    expect(share.hasProgress).toBe(true)
    expect(share.hasTeams).toBe(false)
  })

  it("has no progress while the synced progress is unavailable", () => {
    const share = buildShareImage({
      progressByLane: undefined,
      teams: undefined,
    })
    expect(share.hasProgress).toBe(false)
    expect(share.pointsEarned).toBeNull()
    expect(share.lanes.every((lane) => lane.progress === null)).toBe(true)
  })

  it("lists each lane's teams in stored order with their units", () => {
    const share = buildShareImage({
      progressByLane: undefined,
      teams: source([
        team({ id: "second", sortOrder: 1, name: "Flyers" }),
        team({
          id: "first",
          sortOrder: 0,
          reserveUnitId: "unitR",
          objectiveIndexes: [3, 1],
        }),
        team({ id: "beta", laneId: "beta", name: "Beta team" }),
      ]),
    })

    const alpha = share.lanes[0]?.teams ?? []
    expect(alpha.map((entry) => entry.name)).toEqual(["Team 1", "Flyers"])
    expect(alpha[0]?.objectiveIndexes).toEqual([1, 3])
    expect(alpha[0]?.members).toEqual([
      {
        unitId: "unitA",
        owned: true,
        rank: "Gold1",
        progression: "Legendary:RedFiveStars",
        activeLevel: 40,
        passiveLevel: 35,
      },
      {
        unitId: "unitB",
        owned: true,
        rank: "Silver2",
        progression: "Epic:RedOneStar",
        activeLevel: 1,
        passiveLevel: 1,
      },
      { unitId: "unitC", owned: false },
    ])
    expect(alpha[0]?.reserve).toEqual({ unitId: "unitR", owned: false })
    expect(share.lanes[1]?.teams.map((entry) => entry.id)).toEqual(["beta"])
    expect(share.hasTeams).toBe(true)
  })

  it("shows the run's manual depth, else the estimate", () => {
    const share = buildShareImage({
      progressByLane: undefined,
      teams: source(
        [
          team({
            id: "manual",
            runDepths: [
              { run: 1, expectedBattleClears: 4, recordedAt: "" },
              { run: 2, expectedBattleClears: 7, recordedAt: "" },
            ] as LegendaryEventTeam["runDepths"],
          }),
          team({ id: "estimated", sortOrder: 1 }),
          team({ id: "small", sortOrder: 2, memberUnitIds: ["unitA"] }),
        ],
        {
          estimateTeam: () =>
            ({ depth: 9 }) as ReturnType<
              NonNullable<ShareTeamsSource["estimateTeam"]>
            >,
        }
      ),
    })

    expect(share.lanes[0]?.teams.map((entry) => entry.depth)).toEqual([
      7,
      9,
      null,
    ])
  })

  it("marks ownership unknown without a roster", () => {
    const share = buildShareImage({
      progressByLane: undefined,
      teams: source([team({ id: "t" })], { roster: undefined }),
    })
    expect(share.lanes[0]?.teams[0]?.members[0]).toEqual({
      unitId: "unitA",
      owned: undefined,
    })
  })
})

const readyTeams = (teams: LegendaryEventTeam[]) =>
  ({ kind: "ready", plan: { teams }, units: [], roster: undefined }) as never

describe("hasShareImageContent", () => {
  it("is true with a synced lane", () => {
    expect(
      hasShareImageContent(
        buildProgressGridViewModel(lysanderEvent, progress),
        { kind: "hidden" }
      )
    ).toBe(true)
  })

  it("is true with a saved team and no synced progress", () => {
    expect(
      hasShareImageContent(
        buildProgressGridViewModel(lysanderEvent, undefined),
        readyTeams([team({ id: "t" })])
      )
    ).toBe(true)
  })

  it("is false with neither", () => {
    expect(
      hasShareImageContent(
        buildProgressGridViewModel(lysanderEvent, undefined),
        readyTeams([])
      )
    ).toBe(false)
    expect(hasShareImageContent({ kind: "loading" }, { kind: "loading" })).toBe(
      false
    )
  })
})
