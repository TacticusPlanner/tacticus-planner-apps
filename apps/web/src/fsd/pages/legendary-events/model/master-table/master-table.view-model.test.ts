import { describe, expect, it } from "vitest"

import { utharEvent } from "@/test/fixtures/legendary-events"

import type { LegendaryEventProgress } from "@/entities/legendary-event"

import {
  masterTableFilterCount,
  estimatedAvailability,
  eventsWithoutTeams,
  shownMasterTableSort,
  masterTableEventInputs,
  newCharacters,
  nextMasterTableParams,
  parseMasterTableQuery,
  resolveMasterTableState,
} from "./master-table.view-model"
import type {
  MasterTablePickerEvent,
  UnitSetAvailability,
} from "./master-table.view-model"

const PICKER: MasterTablePickerEvent[] = [
  { id: "votanUthar", archived: false },
  { id: "tauFarsight", archived: false },
  { id: "astarLysander", archived: false },
  { id: "bloodDante", archived: true },
]
const READY: UnitSetAvailability = { unlocked: "ready", inTeams: "ready" }

function resolve(
  search: string,
  {
    teams = [] as string[],
    unitSets = READY,
    estimated = "ready" as const,
    hasNewCharacters = true,
  }: {
    teams?: string[]
    unitSets?: UnitSetAvailability
    estimated?: Parameters<typeof resolveMasterTableState>[0]["estimated"]
    hasNewCharacters?: boolean
  } = {}
) {
  return resolveMasterTableState({
    query: parseMasterTableQuery(new URLSearchParams(search)),
    pickerEvents: PICKER,
    hasTeams: (ids) => ids.some((id) => teams.includes(id)),
    unitSets,
    estimated,
    hasNewCharacters,
  })
}

describe("newCharacters", () => {
  const units = [
    { id: "astarLibrarian", addedInVersion: "1.45" },
    { id: "astarTerminator", addedInVersion: "1.44" },
    { id: "ultraCalgar" },
  ] as unknown as Parameters<typeof newCharacters>[0]

  it("keeps the characters the installed version added, whatever its patch", () => {
    expect(newCharacters(units, "1.45.68.3243")).toEqual({
      version: "1.45",
      unitIds: new Set(["astarLibrarian"]),
    })
  })

  it("is null when the version added none or is unknown", () => {
    expect(newCharacters(units, "1.46.1.1")).toBeNull()
    expect(newCharacters(units, null)).toBeNull()
  })
})

describe("resolveMasterTableState", () => {
  it("defaults to every active and upcoming event, All, Remaining and the total", () => {
    expect(resolve("")).toEqual({
      selectedEventIds: ["votanUthar", "tauFarsight", "astarLysander"],
      unitSet: "all",
      points: "remaining",
      estimatedFallback: null,
      pending: false,
      sort: null,
      q: "",
      onlyNew: false,
    })
  })

  it("lists All by default with new characters only, and keeps a chosen set", () => {
    const teams = ["votanUthar"]
    expect(resolve("", { teams }).unitSet).toBe("inTeams")
    expect(resolve("new=1", { teams })).toMatchObject({
      onlyNew: true,
      unitSet: "all",
    })
    expect(resolve("new=1&units=inTeams", { teams }).unitSet).toBe("inTeams")
  })

  it("doesn't wait for the teams with new characters only", () => {
    const unitSets = { unlocked: "ready", inTeams: "loading" } as const
    expect(resolve("", { unitSets }).pending).toBe(true)
    expect(resolve("new=1", { unitSets }).pending).toBe(false)
  })

  it("ignores new=1 when the version added no character", () => {
    expect(resolve("new=1", { hasNewCharacters: false }).onlyNew).toBe(false)
  })

  it("restores a shared link, in picker order", () => {
    expect(
      resolve(
        "events=tauFarsight,votanUthar&units=unlocked&points=all&sort=tauFarsight"
      )
    ).toMatchObject({
      selectedEventIds: ["votanUthar", "tauFarsight"],
      unitSet: "unlocked",
      points: "all",
      sort: "tauFarsight",
    })
  })

  it("drops unknown ids, and falls back to the default when none is known", () => {
    expect(resolve("events=votanUthar,notAnEvent").selectedEventIds).toEqual([
      "votanUthar",
    ])
    expect(resolve("events=notAnEvent").selectedEventIds).toHaveLength(3)
  })

  it("keeps an empty selection", () => {
    expect(resolve("events=").selectedEventIds).toEqual([])
  })

  it("falls back to defaults for invalid values and a sort outside the selection", () => {
    expect(resolve("units=everyone&points=most&sort=bloodDante")).toMatchObject(
      { unitSet: "all", points: "remaining", sort: null }
    )
  })

  it("derives In teams when a selected plan has a team, only while units is absent", () => {
    expect(resolve("events=tauFarsight").unitSet).toBe("all")
    expect(
      resolve("events=tauFarsight,votanUthar", { teams: ["votanUthar"] })
        .unitSet
    ).toBe("inTeams")
    expect(
      resolve("units=all&events=votanUthar", { teams: ["votanUthar"] }).unitSet
    ).toBe("all")
  })

  it("falls back to All when a set is unavailable", () => {
    expect(
      resolve("units=inTeams", {
        unitSets: { unlocked: "ready", inTeams: "failed" },
      }).unitSet
    ).toBe("all")
    expect(
      resolve("units=unlocked", {
        unitSets: { unlocked: "noRoster", inTeams: "ready" },
      }).unitSet
    ).toBe("all")
  })

  it("keeps a requested set whose input is still loading, pending, instead of falling back", () => {
    expect(
      resolve("units=unlocked", {
        unitSets: { unlocked: "loading", inTeams: "ready" },
      })
    ).toMatchObject({ unitSet: "unlocked", pending: true })
    expect(
      resolve("units=inTeams", {
        unitSets: { unlocked: "ready", inTeams: "loading" },
      })
    ).toMatchObject({ unitSet: "inTeams", pending: true })
    // A set that does not depend on the loading input is not pending.
    expect(
      resolve("units=all", {
        unitSets: { unlocked: "loading", inTeams: "loading" },
      })
    ).toMatchObject({ unitSet: "all", pending: false })
    // The default waits for the plans: it could turn into In teams.
    expect(
      resolve("", {
        teams: ["votanUthar"],
        unitSets: { unlocked: "ready", inTeams: "loading" },
      })
    ).toMatchObject({ unitSet: "all", pending: true })
  })

  it("shows Remaining with a note when Estimated is unavailable", () => {
    expect(
      resolve("points=estimated", { estimated: "unavailable" })
    ).toMatchObject({ points: "remaining", estimatedFallback: "unavailable" })
    expect(
      resolve("points=estimated", { estimated: "noRoster" })
    ).toMatchObject({ points: "remaining", estimatedFallback: "noRoster" })
    expect(resolve("points=estimated", { estimated: "loading" })).toMatchObject(
      {
        points: "estimated",
        estimatedFallback: null,
        pending: true,
      }
    )
    expect(resolve("points=all", { estimated: "loading" })).toMatchObject({
      points: "all",
      pending: false,
    })
  })
})

describe("nextMasterTableParams", () => {
  it("sets, removes and keeps an empty event selection", () => {
    const params = new URLSearchParams("units=all&q=dan")
    const next = nextMasterTableParams(params, {
      points: "estimated",
      q: null,
      events: "",
    })
    expect(next.toString()).toBe("units=all&points=estimated&events=")
  })
})

describe("estimatedAvailability", () => {
  const battles = Object.fromEntries([
    [
      "votanUthar",
      ["alpha", "beta", "gamma"].flatMap((lane) =>
        utharEvent[lane as "alpha"].battleIds.map((id) => ({ id, power: 100 }))
      ),
    ],
  ]) as never
  const config = { status: "ready", config: { unitPower: {} } } as never

  it("is ready with config, battles and a roster", () => {
    expect(
      estimatedAvailability({
        config,
        battles,
        roster: "ready",
        events: [utharEvent],
      })
    ).toBe("ready")
  })

  it("needs a roster, the config and every lane's battles", () => {
    expect(
      estimatedAvailability({ config, battles, roster: "noRoster", events: [] })
    ).toBe("noRoster")
    expect(
      estimatedAvailability({
        config,
        battles,
        roster: "loading",
        events: [utharEvent],
      })
    ).toBe("loading")
    expect(
      estimatedAvailability({
        config: { status: "loading" },
        battles,
        roster: "ready",
        events: [utharEvent],
      })
    ).toBe("loading")
    expect(
      estimatedAvailability({
        config: { status: "failed", retry: () => {}, missing: ["unitPower"] },
        battles,
        roster: "ready",
        events: [utharEvent],
      })
    ).toBe("unavailable")
    expect(
      estimatedAvailability({
        config,
        battles: "loading",
        roster: "ready",
        events: [utharEvent],
      })
    ).toBe("loading")
    expect(
      estimatedAvailability({
        config,
        battles: {},
        roster: "ready",
        events: [utharEvent],
      })
    ).toBe("unavailable")
  })

  it("is unavailable without power data (no unit-power dataset)", () => {
    expect(
      estimatedAvailability({
        config: { status: "ready", config: { unitPower: null } } as never,
        battles,
        roster: "ready",
        events: [utharEvent],
      })
    ).toBe("unavailable")
  })
})

describe("masterTableEventInputs", () => {
  const NOW = Date.parse("2026-10-16T00:00:00Z")
  const progress = (currentPoints: number) =>
    ({
      id: "votanUthar",
      currentEventRun: null,
      currentPoints,
      alpha: null,
      beta: null,
      gamma: null,
    }) as unknown as LegendaryEventProgress

  it("reads depths for the next run between runs (Uthar: run 3)", () => {
    const [input] = masterTableEventInputs({
      events: [
        {
          ...utharEvent,
          eventStageStartDatesUtc: [
            "2026-03-08T00:00:00Z",
            "2026-10-04T00:00:00Z",
          ],
        },
      ],
      plans: undefined,
      progress: [progress(13_139)],
      battles: undefined,
      nowMs: NOW,
    })

    expect(input?.run).toBe(3)
  })

  it("reads depths for run 1 when the run is unknown", () => {
    const [input] = masterTableEventInputs({
      events: [{ ...utharEvent, eventStageStartDatesUtc: [] }],
      plans: undefined,
      progress: [progress(12_530)],
      battles: undefined,
      nowMs: NOW,
    })

    expect(input?.run).toBe(1)
  })
})

describe("eventsWithoutTeams", () => {
  const member = (id: string) => ({ memberUnitIds: [id, `${id}2`, `${id}3`] })
  const plans = [
    { eventId: "astarLysander", teams: [member("a")] },
    // Only an incomplete team: In teams lists nobody for it.
    { eventId: "votanUthar", teams: [{ memberUnitIds: ["b", "c"] }] },
  ] as unknown as Parameters<typeof eventsWithoutTeams>[0]["plans"]
  const eventIds = ["astarLysander", "votanUthar", "tauFarsight"]

  it("lists the events with no complete team (or no plan) in In teams", () => {
    expect(eventsWithoutTeams({ eventIds, plans, unitSet: "inTeams" })).toEqual(
      ["votanUthar", "tauFarsight"]
    )
  })

  it("is empty outside In teams or while the plans are unknown", () => {
    expect(eventsWithoutTeams({ eventIds, plans, unitSet: "all" })).toEqual([])
    expect(
      eventsWithoutTeams({ eventIds, plans: undefined, unitSet: "inTeams" })
    ).toEqual([])
  })
})

describe("masterTableFilterCount", () => {
  const picker = [
    { id: "a", archived: false },
    { id: "b", archived: false },
    { id: "c", archived: true },
  ] as unknown as Parameters<typeof masterTableFilterCount>[1]

  it("counts new characters only, a unit set other than All and an event selection other than the default", () => {
    expect(
      masterTableFilterCount(
        { onlyNew: false, unitSet: "all", selectedEventIds: ["a", "b"] },
        picker
      )
    ).toBe(0)
    expect(
      masterTableFilterCount(
        { onlyNew: false, unitSet: "all", selectedEventIds: ["a"] },
        picker
      )
    ).toBe(1)
    expect(
      masterTableFilterCount(
        {
          onlyNew: false,
          unitSet: "unlocked",
          selectedEventIds: ["a", "b", "c"],
        },
        picker
      )
    ).toBe(2)
    expect(
      masterTableFilterCount(
        { onlyNew: true, unitSet: "all", selectedEventIds: ["a", "b"] },
        picker
      )
    ).toBe(1)
  })
})

describe("shownMasterTableSort", () => {
  it("keeps a sort by an event that has columns, and the total sort", () => {
    expect(shownMasterTableSort("astarLysander", ["tauFarsight"])).toBe(
      "astarLysander"
    )
    expect(shownMasterTableSort(null, ["tauFarsight"])).toBeNull()
  })

  it("falls back to the total for an event collapsed to No teams", () => {
    expect(shownMasterTableSort("tauFarsight", ["tauFarsight"])).toBeNull()
  })
})
