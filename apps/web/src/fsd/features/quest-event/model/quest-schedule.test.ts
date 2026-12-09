import { describe, expect, it } from "vitest"

import { lastQuestHero, questSchedule } from "./quest-schedule"

const definitions = new Map([
  ["quest", { type: "Quest" }],
  ["hse", { type: "HSE" }],
])
const run = (
  hero: string,
  start: string,
  end: string,
  definitionId = "quest"
) => ({
  definitionId,
  startUtc: start,
  endUtc: end,
  parameters: { featuredCharacterId: hero },
})
const nowMs = Date.parse("2026-12-17T12:00:00Z")

describe("questSchedule", () => {
  it("keeps one run per hero in start order and marks live, next, later and past", () => {
    const schedule = questSchedule(
      [
        run("votanChampion", "2026-11-11T00:00:00Z", "2026-11-14T00:00:00Z"),
        run("tyranParasite", "2026-12-16T00:00:00Z", "2026-12-19T00:00:00Z"),
        run("astarEradicator", "2027-01-20T00:00:00Z", "2027-01-23T00:00:00Z"),
        run("astarEradicator", "2026-10-21T00:00:00Z", "2026-10-24T00:00:00Z"),
        run("orksWeirdboy", "2027-01-06T00:00:00Z", "2027-01-09T00:00:00Z"),
        run("hseHero", "2026-12-16T00:00:00Z", "2026-12-19T00:00:00Z", "hse"),
      ],
      definitions,
      nowMs
    )

    expect(schedule.map(({ heroId, status }) => [heroId, status])).toEqual([
      ["votanChampion", "past"],
      ["tyranParasite", "live"],
      ["orksWeirdboy", "next"],
      ["astarEradicator", "later"],
    ])
  })

  it("keeps the latest past run when a hero has no upcoming one", () => {
    const schedule = questSchedule(
      [
        run("votanChampion", "2026-08-01T00:00:00Z", "2026-08-04T00:00:00Z"),
        run("votanChampion", "2026-11-11T00:00:00Z", "2026-11-14T00:00:00Z"),
      ],
      definitions,
      nowMs
    )

    expect(schedule).toEqual([
      {
        heroId: "votanChampion",
        startUtc: "2026-11-11T00:00:00Z",
        endUtc: "2026-11-14T00:00:00Z",
        status: "past",
      },
    ])
  })

  it("marks no run next when the nearest starts past the look-ahead", () => {
    const schedule = questSchedule(
      [run("orksWeirdboy", "2027-06-06T00:00:00Z", "2027-06-09T00:00:00Z")],
      definitions,
      nowMs,
      120 * 86_400_000
    )
    expect(schedule.map(({ status }) => status)).toEqual(["later"])
  })
})

describe("lastQuestHero", () => {
  it("picks the run that ended last, even for a hero with a run far ahead", () => {
    const entries = [
      run("votanChampion", "2026-11-11T00:00:00Z", "2026-11-14T00:00:00Z"),
      run("astarEradicator", "2026-12-01T00:00:00Z", "2026-12-04T00:00:00Z"),
      run("astarEradicator", "2027-06-01T00:00:00Z", "2027-06-04T00:00:00Z"),
      run("hseHero", "2026-12-10T00:00:00Z", "2026-12-13T00:00:00Z", "hse"),
    ]
    expect(lastQuestHero(entries, definitions, nowMs)).toBe("astarEradicator")
  })

  it("is null before any quest has ended", () => {
    expect(
      lastQuestHero(
        [run("orksWeirdboy", "2027-01-06T00:00:00Z", "2027-01-09T00:00:00Z")],
        definitions,
        nowMs
      )
    ).toBeNull()
  })
})
