import { describe, expect, it } from "vitest"

import type {
  LeaderboardRow,
  LegendaryEventUnit,
} from "@/entities/legendary-event"

import { laneLeaderboardBody } from "./leaderboard.view-model"
import type { LeaderboardFilterInput } from "./leaderboard.view-model"

const leaderboardRow = (
  id: string,
  name: string,
  overrides: Partial<LeaderboardRow> = {}
): LeaderboardRow => ({
  unit: { id, name } as LegendaryEventUnit,
  ownership: "owned",
  satisfiedKeys: [],
  pointsPerBattle: 100,
  remainingPoints: 1000,
  objectivesCount: 0,
  objectives: [],
  ...overrides,
})

const rows = [
  leaderboardRow("ultraCalgar", "Calgar"),
  leaderboardRow("nauseousRotbone", "Nauseous", { ownership: "locked" }),
  leaderboardRow("blackHaarken", "Haarken"),
]

const input = (
  overrides: Partial<LeaderboardFilterInput> = {}
): LeaderboardFilterInput => ({
  query: "",
  onlyUnlocked: false,
  objectiveKeys: new Set(),
  figure: "remaining",
  nameOf: (unit) => unit.name,
  locale: "en",
  ...overrides,
})

const unitIds = (body: ReturnType<typeof laneLeaderboardBody>) =>
  body.kind === "rows" ? body.rows.map((row) => row.unit.id) : body.kind

const searchInput = (query: string) =>
  input({
    query,
    searchNamesOf: (id) => (id === "nauseousRotbone" ? ["Rotbone"] : []),
    factionNameOf: (id) =>
      id === "blackHaarken" ? "Black Legion" : "Ultramarines",
  })

describe("laneLeaderboardBody name search", () => {
  it("keeps every row for a blank query, in the usual order", () => {
    expect(unitIds(laneLeaderboardBody(rows, input({ query: "  " })))).toEqual([
      "ultraCalgar",
      "blackHaarken",
      "nauseousRotbone",
    ])
  })

  it("matches the shown name loosely, other names and a faction word", () => {
    expect(unitIds(laneLeaderboardBody(rows, searchInput("CALG")))).toEqual([
      "ultraCalgar",
    ])
    expect(unitIds(laneLeaderboardBody(rows, searchInput("rotb")))).toEqual([
      "nauseousRotbone",
    ])
    expect(unitIds(laneLeaderboardBody(rows, searchInput("legion")))).toEqual([
      "blackHaarken",
    ])
  })

  it("says the search matched nothing before checking the filters", () => {
    expect(
      laneLeaderboardBody(
        rows,
        input({
          query: " zzz ",
          onlyUnlocked: true,
          objectiveKeys: new Set(["x"]),
        })
      )
    ).toEqual({ kind: "noneMatchSearch", query: "zzz" })
  })

  it("names the filter that hides a unit the search found", () => {
    expect(
      laneLeaderboardBody(rows, input({ query: "nause", onlyUnlocked: true }))
    ).toEqual({ kind: "noUnlocked" })
  })

  it("still reports a lane nobody can play", () => {
    expect(laneLeaderboardBody([], input({ query: "calgar" }))).toEqual({
      kind: "noEligible",
    })
  })
})
