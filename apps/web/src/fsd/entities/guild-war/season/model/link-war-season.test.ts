import { describe, expect, it } from "vitest"

import { linkWarSeasonId } from "./link-war-season"

const season = (id: string, boardIds: string[]) => ({
  id,
  maps: boardIds.map((boardId) => ({ boardId })),
})

const calendarRow = (configId: string, start: string, end: string) => ({
  definitionId: "guild-war-season",
  startUtc: start,
  endUtc: end,
  parameters: { seasonConfigId: configId, season: 29 },
})

const startsOnMs = Date.parse("2026-12-10T21:30:00Z")

describe("linkWarSeasonId", () => {
  it("picks the only season whose map pool holds every board", () => {
    const seasons = [
      season("guildWarSeasonB", ["MC1_11", "C1_23"]),
      season("guildWarSeasonC", ["MC1_31", "C1_15", "C1_23"]),
    ]

    expect(linkWarSeasonId(["MC1_31", "C1_15"], seasons, [], startsOnMs)).toBe(
      "guildWarSeasonC"
    )
  })

  it("asks the calendar when several seasons fit", () => {
    const seasons = [
      season("guildWarSeasonA", ["C1_23"]),
      season("guildWarSeasonB", ["C1_23"]),
    ]
    const calendar = [
      calendarRow(
        "guildWarSeasonB",
        "2026-12-01T00:00:00Z",
        "2026-12-31T00:00:00Z"
      ),
    ]

    expect(linkWarSeasonId(["C1_23"], seasons, calendar, startsOnMs)).toBe(
      "guildWarSeasonB"
    )
  })

  it("falls back to the calendar's season when no pool fits", () => {
    const seasons = [
      season("guildWarSeasonA", ["C1_23"]),
      season("guildWarSeasonD", []),
    ]
    const calendar = [
      calendarRow(
        "guildWarSeasonD",
        "2026-12-01T00:00:00Z",
        "2026-12-31T00:00:00Z"
      ),
    ]

    expect(linkWarSeasonId(["NEW_1"], seasons, calendar, startsOnMs)).toBe(
      "guildWarSeasonD"
    )
    expect(linkWarSeasonId(["NEW_1"], [], calendar, startsOnMs)).toBeUndefined()
  })
  it("names no season when no pool fits and the calendar has none", () => {
    const seasons = [
      season("guildWarSeasonA", ["C1_23"]),
      season("guildWarSeasonB", ["MC1_11"]),
    ]

    expect(linkWarSeasonId(["NEW_1"], seasons, [], startsOnMs)).toBeUndefined()
  })

  it("names no season when several pools fit and the calendar names neither", () => {
    const seasons = [
      season("guildWarSeasonA", ["C1_23"]),
      season("guildWarSeasonB", ["C1_23"]),
    ]

    expect(linkWarSeasonId(["C1_23"], seasons, [], startsOnMs)).toBeUndefined()
  })
})
