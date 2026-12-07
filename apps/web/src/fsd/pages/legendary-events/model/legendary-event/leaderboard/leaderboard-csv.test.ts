import { describe, expect, it } from "vitest"

import type {
  CrossLaneLeaderboardRow,
  LeaderboardRow,
  LegendaryEventUnit,
} from "@/entities/legendary-event"

import { crossLaneLeaderboardCsv, laneLeaderboardCsv } from "./leaderboard-csv"
import type { LeaderboardCsvText } from "./leaderboard-csv"

const text: LeaderboardCsvText = {
  unitName: (unit) => unit.name,
  progression: (value) => value.replace(":", " "),
  rank: (rank) => rank,
  lane: (laneId) => laneId.charAt(0).toUpperCase() + laneId.slice(1),
  figure: "Remaining",
  locked: "Locked",
  unit: "Unit",
  progressionHeader: "Progression",
  rankHeader: "Rank",
  objectives: "Objectives",
  clears: "Clears",
  laneFigure: (lane) => `${lane} (Remaining)`,
  laneObjectives: (lane) => `${lane} objectives`,
  total: "Total (Remaining)",
}

const unit = (id: string, name: string) => ({ id, name }) as LegendaryEventUnit

const calgar: LeaderboardRow = {
  unit: unit("ultraCalgar", "Marneus Calgar"),
  ownership: "owned",
  progression: "Legendary:RedFiveStars",
  rank: "Diamond3",
  satisfiedKeys: ["flying"],
  pointsPerBattle: 180,
  remainingPoints: 900,
  objectivesCount: 1,
  objectives: [true, false],
}

const haarken: LeaderboardRow = {
  unit: unit("blackHaarken", "Haarken Worldclaimer, Herald"),
  ownership: "locked",
  satisfiedKeys: ["flying", "psyker"],
  pointsPerBattle: 230,
  remainingPoints: 2300,
  objectivesCount: 2,
  objectives: [true, true],
}

const objectives = [{ label: "Flying" }, { label: "Psyker" }]

describe("laneLeaderboardCsv", () => {
  it("writes the table's columns for the shown figure, rows in the given order", () => {
    expect(
      laneLeaderboardCsv([haarken, calgar], {
        figure: "remaining",
        objectives,
        text,
      })
    ).toBe(
      "Unit,Progression,Rank,Flying,Psyker,Remaining,Objectives\r\n" +
        '"Haarken Worldclaimer, Herald",,Locked,true,true,2300,2\r\n' +
        "Marneus Calgar,Legendary RedFiveStars,Diamond3,true,false,900,1\r\n"
    )
  })

  it("writes points per battle when scored points aren't deducted", () => {
    const csv = laneLeaderboardCsv([calgar], {
      figure: "perBattle",
      objectives,
      text: { ...text, figure: "Per battle" },
    })
    expect(csv.split("\r\n")).toEqual([
      "Unit,Progression,Rank,Flying,Psyker,Per battle,Objectives",
      "Marneus Calgar,Legendary RedFiveStars,Diamond3,true,false,180,1",
      "",
    ])
  })

  it("adds the clears depth when the column is shown, blank without an estimate", () => {
    const csv = laneLeaderboardCsv([calgar, haarken], {
      figure: "remaining",
      objectives,
      clearsOf: (unitId) =>
        unitId === "ultraCalgar"
          ? { kind: "estimate", depth: 7 }
          : { kind: "none" },
      text,
    })
    expect(csv.split("\r\n")).toEqual([
      "Unit,Progression,Rank,Flying,Psyker,Remaining,Objectives,Clears",
      "Marneus Calgar,Legendary RedFiveStars,Diamond3,true,false,900,1,7",
      '"Haarken Worldclaimer, Herald",,Locked,true,true,2300,2,',
      "",
    ])
  })

  it("leaves progression and rank blank while ownership is unknown", () => {
    const unknown: LeaderboardRow = {
      ...calgar,
      ownership: "unknown",
      progression: undefined,
      rank: undefined,
    }
    expect(
      laneLeaderboardCsv([unknown], { figure: "remaining", objectives, text })
        .split("\r\n", 2)
        .at(1)
    ).toBe("Marneus Calgar,,,true,false,900,1")
  })
})

describe("crossLaneLeaderboardCsv", () => {
  const groups = [
    {
      laneId: "alpha" as const,
      chips: [
        { key: "flying", label: "Flying", icon: undefined },
        { key: "psyker", label: "Psyker", icon: undefined },
      ],
    },
    {
      laneId: "gamma" as const,
      chips: [{ key: "flying", label: "Flying", icon: undefined }],
    },
  ]
  const row: CrossLaneLeaderboardRow = {
    unit: unit("blackHaarken", "Haarken"),
    ownership: "owned",
    progression: "Epic:RedTwoStars",
    rank: "Gold1",
    satisfiedKeys: ["flying", "psyker"],
    lanes: {
      alpha: { pointsPerBattle: 230, remainingPoints: 1500 },
      beta: { pointsPerBattle: 100, remainingPoints: 400 },
      gamma: undefined,
    },
  }

  it("writes each shown lane's figure and met objectives, blank where the lane disallows the unit", () => {
    expect(
      crossLaneLeaderboardCsv([row], {
        figure: "remaining",
        laneIds: ["alpha", "gamma"],
        groups,
        text,
      }).split("\r\n")
    ).toEqual([
      "Unit,Progression,Rank,Alpha (Remaining),Gamma (Remaining),Total (Remaining),Alpha objectives,Gamma objectives",
      "Haarken,Epic RedTwoStars,Gold1,1500,,1500,Flying; Psyker,",
      "",
    ])
  })

  it("totals the shown lanes only, for the shown figure", () => {
    expect(
      crossLaneLeaderboardCsv([row], {
        figure: "perBattle",
        laneIds: ["alpha", "beta"],
        groups,
        text,
      })
        .split("\r\n", 2)
        .at(1)
    ).toBe("Haarken,Epic RedTwoStars,Gold1,230,100,330,Flying; Psyker,")
  })
})
