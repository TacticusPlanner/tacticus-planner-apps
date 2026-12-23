import { useLocation, useNavigationType } from "react-router"
import { beforeEach, describe, expect, it } from "vitest"

import type { UnitFilterOptions } from "@/features/unit-filters"
import { act, renderHook } from "@/test/render"

import { defaultCollectionQuery } from "./collection-query"
import { useCollectionQuery } from "./use-collection-query"
import { readPreference, storedPreference, writePreference } from "@/shared/lib"

const named = (...ids: string[]) => ids.map((id) => ({ id, name: id }))
const options: UnitFilterOptions = {
  factions: ["Ultramarines", "BlackLegion", "Aeldari"].map((id) => ({
    id,
    name: id,
    alliance: "Imperial",
  })),
  hits: [1, 2, 3, 4],
  movements: [2, 3, 4],
  ranges: [2, 3],
  damageTypes: named("Bolter", "Psychic"),
  traits: named("Psyker", "Flying", "Mechanical"),
  shardSources: ["Standard", "Elite", "none"],
}

const TEAM_IDS = ["team-a", "team-b"]

function renderAt(
  entry: string,
  {
    catalogLoading = false,
    teamIds = TEAM_IDS,
    persist,
  }: {
    catalogLoading?: boolean
    /** `"loading"`: the player's teams are not known yet. */
    teamIds?: readonly string[] | "loading"
    persist?: boolean
  } = {}
) {
  const catalog = catalogLoading ? undefined : options
  const teams = teamIds === "loading" ? undefined : teamIds
  return renderHook(
    () => ({
      state: useCollectionQuery(catalog, teams, { persist }),
      location: useLocation(),
      navigationType: useNavigationType(),
    }),
    { route: "/my-game/collection", initialEntries: [entry] }
  )
}

describe("useCollectionQuery", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("starts from the default query without parameters", () => {
    const { result } = renderAt("/my-game/collection")
    expect(result.current.state.query).toEqual(defaultCollectionQuery)
  })

  describe("without persisting (a roster shared by link)", () => {
    it("reads the remembered settings but never writes them", () => {
      const view = storedPreference("collection", "view")
      const quick = storedPreference("collection", "quick")
      writePreference(view, "roster")
      writePreference(quick, "canAscend")
      const { result } = renderAt("/my-game/collection", { persist: false })
      expect(result.current.state.query.view).toBe("roster")

      act(() => result.current.state.update({ view: "cards", sort: "shards" }))
      act(() => result.current.state.clear())

      expect(result.current.state.query).toMatchObject({
        view: "cards",
        sort: "shards",
        quick: null,
      })
      expect(readPreference(view)).toBe("roster")
      expect(readPreference(quick)).toBe("canAscend")
      expect(readPreference(storedPreference("collection", "sort"))).toBe(
        undefined
      )
    })
  })

  it("reads every part of the query from the URL", () => {
    const { result } = renderAt(
      "/my-game/collection?q=ti&alliance=Xenos&faction=Aeldari,Ultramarines&rarity=Epic,Legendary&rankMin=Gold1&rankMax=Diamond3&owned=owned&kind=mow&sort=shards"
    )
    expect(result.current.state.query).toEqual({
      ...defaultCollectionQuery,
      search: "ti",
      alliance: "Xenos",
      factions: ["Aeldari", "Ultramarines"],
      rarities: ["Epic", "Legendary"],
      rankMin: "Gold1",
      rankMax: "Diamond3",
      hideUnowned: true,
      kind: "mow",
      sort: "shards",
    })
  })

  it("reads the quick filter from this browser, not the URL", () => {
    writePreference(storedPreference("collection", "quick"), "canAscend")
    const { result } = renderAt("/my-game/collection?quick=needToLevel")
    expect(result.current.state.query.quick).toBe("canAscend")
  })

  it("remembers the quick filter in this browser without touching the URL", () => {
    const { result } = renderAt("/my-game/collection?alliance=Chaos")
    act(() => result.current.state.update({ quick: "needToLevel" }))
    expect(result.current.state.query.quick).toBe("needToLevel")
    expect(readPreference(storedPreference("collection", "quick"))).toBe(
      "needToLevel"
    )
    expect(result.current.location.search).toBe("?alliance=Chaos")
  })

  it("reads the stars range and the combat filters", () => {
    const { result } = renderAt(
      "/my-game/collection?starsMin=Legendary:RedThreeStars&summons=forced&abilityRole=damage&abilityTarget=aoe&abilityAttack=ranged&attack=ranged&hitsMin=2&hitsMax=3&move=3&rangeMax=2&damage=Bolter,Psychic&trait=Psyker&source=Elite,none"
    )
    expect(result.current.state.query).toMatchObject({
      starsMin: "Legendary:RedThreeStars",
      starsMax: null,
      summons: "forced",
      abilityRole: "damage",
      abilityTarget: "aoe",
      abilityAttack: "ranged",
      attack: "ranged",
      hitsMin: 2,
      hitsMax: 3,
      movement: 3,
      rangeMin: null,
      rangeMax: 2,
      damageTypes: ["Bolter", "Psychic"],
      traits: ["Psyker"],
      shardSources: ["Elite", "none"],
    })
    expect(result.current.location.search).toContain("source=Elite")
  })

  it("drops an unknown trait and a number the catalog does not offer", () => {
    const { result } = renderAt(
      "/my-game/collection?trait=Psyker,Teleporter&move=9&hitsMin=x&summons=sometimes"
    )
    expect(result.current.state.query).toMatchObject({
      summons: null,
      traits: ["Psyker"],
      movement: null,
      hitsMin: null,
    })
    expect(result.current.location.search).toBe("?trait=Psyker")
  })

  it("swaps a hits range set backwards", () => {
    const { result } = renderAt("/my-game/collection?hitsMin=4&hitsMax=2")
    expect(result.current.state.query).toMatchObject({
      hitsMin: 2,
      hitsMax: 4,
    })
    expect(result.current.location.search).toBe("?hitsMin=2&hitsMax=4")
  })

  it("reads the ability level ranges, swapping one set backwards and dropping a level out of 1-60", () => {
    const { result } = renderAt(
      "/my-game/collection?ability1Min=35&ability1Max=1&ability2Min=0&ability2Max=60"
    )
    expect(result.current.state.query).toMatchObject({
      ability1Min: 1,
      ability1Max: 35,
      ability2Min: null,
      ability2Max: 60,
    })
    expect(result.current.location.search).toBe(
      "?ability1Min=1&ability1Max=35&ability2Max=60"
    )
  })

  it("keeps catalog-checked values while the catalog loads", () => {
    const { result } = renderAt("/my-game/collection?trait=Psyker&move=3", {
      catalogLoading: true,
    })
    expect(result.current.state.query).toMatchObject({
      traits: [],
      movement: null,
    })
    expect(result.current.location.search).toBe("?trait=Psyker&move=3")
  })

  it("restores changes after a reload (URL parts and the remembered quick filter)", () => {
    const first = renderAt("/my-game/collection")
    act(() =>
      first.result.current.state.update({
        alliance: "Xenos",
        quick: "canAscend",
        sort: "shards",
      })
    )
    const reloaded = first.result.current.location
    expect(first.result.current.navigationType).toBe("REPLACE")
    first.unmount()

    const second = renderAt(`${reloaded.pathname}${reloaded.search}`)
    expect(second.result.current.state.query).toMatchObject({
      alliance: "Xenos",
      quick: "canAscend",
      sort: "shards",
    })
  })

  it("removes an invalid value from the URL and does not apply it", () => {
    const { result } = renderAt("/my-game/collection?kind=robot&alliance=Chaos")
    expect(result.current.state.query.kind).toBeNull()
    expect(result.current.location.search).toBe("?alliance=Chaos")
  })

  it("ignores an unknown remembered quick filter", () => {
    writePreference(storedPreference("collection", "quick"), "readyToAscend")
    const { result } = renderAt("/my-game/collection")
    expect(result.current.state.query.quick).toBeNull()
  })

  it("fixes several invalid values in one replacement", () => {
    const { result } = renderAt(
      "/my-game/collection?alliance=bogus&kind=bogus&sort=bogus&owned=owned"
    )
    expect(result.current.state.query).toMatchObject({
      alliance: null,
      kind: null,
      sort: "rarity",
      hideUnowned: true,
    })
    expect(result.current.location.search).toBe("?owned=owned")
  })

  it("keeps the valid items of a list with an unknown one", () => {
    const { result } = renderAt(
      "/my-game/collection?faction=BlackLegion,RemovedFaction,Aeldari&rarity=Epic,Shiny"
    )
    expect(result.current.state.query).toMatchObject({
      factions: ["BlackLegion", "Aeldari"],
      rarities: ["Epic"],
    })
    expect(
      new URLSearchParams(result.current.location.search).get("faction")
    ).toBe("BlackLegion,Aeldari")
    expect(
      new URLSearchParams(result.current.location.search).get("rarity")
    ).toBe("Epic")
  })

  it("swaps a rank range set backwards", () => {
    const { result } = renderAt(
      "/my-game/collection?rankMin=Diamond3&rankMax=Stone1"
    )
    expect(result.current.state.query).toMatchObject({
      rankMin: "Stone1",
      rankMax: "Diamond3",
    })
    expect(result.current.location.search).toBe(
      "?rankMin=Stone1&rankMax=Diamond3"
    )
  })

  it("keeps an unknown-yet faction list while the catalog loads", () => {
    const { result } = renderAt("/my-game/collection?faction=Aeldari", {
      catalogLoading: true,
    })
    expect(result.current.state.query.factions).toEqual([])
    expect(result.current.location.search).toBe("?faction=Aeldari")
  })

  describe("teams", () => {
    it("reads the picked teams from ?team=", () => {
      const { result } = renderAt("/my-game/collection?team=team-b,team-a")
      expect(result.current.state.query.teams).toEqual(["team-b", "team-a"])
    })

    it("drops a team the player no longer has and keeps the rest", () => {
      const { result } = renderAt("/my-game/collection?team=team-a,deleted")
      expect(result.current.state.query.teams).toEqual(["team-a"])
      expect(result.current.location.search).toBe("?team=team-a")
    })

    it("keeps the ids as they are while the teams load", () => {
      const { result } = renderAt("/my-game/collection?team=team-a,later", {
        teamIds: "loading",
      })
      expect(result.current.state.query.teams).toEqual(["team-a", "later"])
      expect(result.current.location.search).toBe("?team=team-a,later")
    })

    it("drops every team for a player with none", () => {
      const { result } = renderAt("/my-game/collection?team=team-a&kind=mow", {
        teamIds: [],
      })
      expect(result.current.state.query.teams).toEqual([])
      expect(result.current.location.search).toBe("?kind=mow")
    })

    it("writes the picked teams to the URL and clears them with the other filters", () => {
      const { result } = renderAt("/my-game/collection")
      act(() => result.current.state.update({ teams: ["team-a", "team-b"] }))
      expect(
        new URLSearchParams(result.current.location.search).get("team")
      ).toBe("team-a,team-b")
      act(() => result.current.state.clear())
      expect(result.current.state.query.teams).toEqual([])
      expect(result.current.location.search).toBe("")
    })
  })

  describe("goals", () => {
    it.each(["with", "without"] as const)(
      "reads and writes ?goals=%s and clears it with the other filters",
      (goals) => {
        const { result } = renderAt(`/my-game/collection?goals=${goals}`)
        expect(result.current.state.query.goals).toBe(goals)
        act(() => result.current.state.clear())
        expect(result.current.state.query.goals).toBeNull()
        expect(result.current.location.search).toBe("")
        act(() => result.current.state.update({ goals }))
        expect(result.current.location.search).toBe(`?goals=${goals}`)
      }
    )

    it("drops an unknown value from the URL", () => {
      const { result } = renderAt("/my-game/collection?goals=some")
      expect(result.current.state.query.goals).toBeNull()
      expect(result.current.location.search).toBe("")
    })
  })

  it("applies the remembered sort when the URL has none", () => {
    const first = renderAt("/my-game/collection")
    act(() => first.result.current.state.update({ sort: "rank" }))
    first.unmount()

    const fresh = renderAt("/my-game/collection")
    expect(fresh.result.current.state.query).toEqual({
      ...defaultCollectionQuery,
      sort: "rank",
    })
  })

  it("lets the URL sort win over the remembered one", () => {
    writePreference(storedPreference("collection", "sort"), "rank")
    const { result } = renderAt("/my-game/collection?sort=abilities")
    expect(result.current.state.query.sort).toBe("abilities")
  })

  it("clears every filter in one replacement and keeps the sort", () => {
    writePreference(storedPreference("collection", "quick"), "needToLevel")
    const { result } = renderAt(
      "/my-game/collection?q=ti&alliance=Imperial&sort=rank"
    )
    const historyLength = window.history.length
    act(() => result.current.state.clear())

    expect(result.current.state.query).toEqual({
      ...defaultCollectionQuery,
      sort: "rank",
    })
    expect(result.current.location.search).toBe("?sort=rank")
    expect(readPreference(storedPreference("collection", "quick"))).toBe("")
    expect(result.current.navigationType).toBe("REPLACE")
    expect(window.history.length).toBe(historyLength)
  })

  describe("view", () => {
    it("keeps the default Cards view out of the URL", () => {
      const { result } = renderAt("/my-game/collection?view=roster")
      act(() => result.current.state.update({ view: "cards" }))
      expect(result.current.state.query.view).toBe("cards")
      expect(result.current.location.search).toBe("")
    })

    it("writes the view to the URL so a reload restores it", () => {
      const first = renderAt("/my-game/collection")
      act(() => first.result.current.state.update({ view: "roster" }))
      const reloaded = first.result.current.location
      expect(reloaded.search).toBe("?view=roster")
      expect(first.result.current.navigationType).toBe("REPLACE")
      first.unmount()
      localStorage.clear()

      const second = renderAt(`${reloaded.pathname}${reloaded.search}`)
      expect(second.result.current.state.query.view).toBe("roster")
    })

    it("applies the remembered view when the URL has none", () => {
      const first = renderAt("/my-game/collection")
      act(() => first.result.current.state.update({ view: "roster" }))
      first.unmount()

      const fresh = renderAt("/my-game/collection")
      expect(fresh.result.current.state.query).toEqual({
        ...defaultCollectionQuery,
        view: "roster",
      })
    })

    it("removes an unknown view and shows the remembered one", () => {
      writePreference(storedPreference("collection", "view"), "roster")
      const { result } = renderAt("/my-game/collection?view=gallery&kind=mow")
      expect(result.current.state.query.view).toBe("roster")
      expect(result.current.location.search).toBe("?kind=mow")
    })

    it("does not remember a view that arrived in a link", () => {
      const linked = renderAt("/my-game/collection?view=roster")
      expect(linked.result.current.state.query.view).toBe("roster")
      linked.unmount()

      const fresh = renderAt("/my-game/collection")
      expect(fresh.result.current.state.query.view).toBe("cards")
    })

    it("keeps the view when filters are cleared", () => {
      writePreference(storedPreference("collection", "quick"), "needToLevel")
      const { result } = renderAt("/my-game/collection?q=ti&view=roster")
      act(() => result.current.state.clear())
      expect(result.current.state.query.view).toBe("roster")
      expect(result.current.location.search).toBe("?view=roster")
    })
  })

  it("keeps Hide unowned when filters are cleared", () => {
    const { result } = renderAt("/my-game/collection?owned=owned&q=ti")
    act(() => result.current.state.clear())
    expect(result.current.location.search).toBe("?owned=owned")
  })

  it("drops the removed Not owned value from an old link", () => {
    const { result } = renderAt("/my-game/collection?owned=unowned&kind=mow")
    expect(result.current.state.query.hideUnowned).toBe(false)
    expect(result.current.location.search).toBe("?kind=mow")
  })

  describe("grouping", () => {
    it("keeps the default faction grouping out of the URL", () => {
      const { result } = renderAt("/my-game/collection?group=none")
      expect(result.current.state.query.group).toBe("none")
      act(() => result.current.state.update({ group: "faction" }))
      expect(result.current.location.search).toBe("")
    })

    it("applies the remembered grouping when the URL has none", () => {
      const first = renderAt("/my-game/collection")
      act(() => first.result.current.state.update({ group: "none" }))
      expect(first.result.current.location.search).toBe("?group=none")
      first.unmount()

      const fresh = renderAt("/my-game/collection")
      expect(fresh.result.current.state.query).toEqual({
        ...defaultCollectionQuery,
        group: "none",
      })
    })

    it("removes an unknown grouping and does not remember a linked one", () => {
      const bad = renderAt("/my-game/collection?group=alliance")
      expect(bad.result.current.state.query.group).toBe("faction")
      expect(bad.result.current.location.search).toBe("")
      bad.unmount()

      const linked = renderAt("/my-game/collection?group=none")
      expect(linked.result.current.state.query.group).toBe("none")
      linked.unmount()
      const fresh = renderAt("/my-game/collection")
      expect(fresh.result.current.state.query.group).toBe("faction")
    })

    it("keeps the grouping when filters are cleared", () => {
      const { result } = renderAt("/my-game/collection?q=ti&group=none")
      act(() => result.current.state.clear())
      expect(result.current.location.search).toBe("?group=none")
    })
  })

  describe("faction order", () => {
    it("defaults to release date and keeps it out of the URL", () => {
      const { result } = renderAt("/my-game/collection?factions=power")
      expect(result.current.state.query.factionOrder).toBe("power")
      act(() => result.current.state.update({ factionOrder: "release" }))
      expect(result.current.state.query.factionOrder).toBe("release")
      expect(result.current.location.search).toBe("")
    })

    it("remembers the picked order when the URL has none", () => {
      const first = renderAt("/my-game/collection")
      act(() => first.result.current.state.update({ factionOrder: "unlocked" }))
      expect(first.result.current.location.search).toBe("?factions=unlocked")
      first.unmount()

      const fresh = renderAt("/my-game/collection")
      expect(fresh.result.current.state.query).toEqual({
        ...defaultCollectionQuery,
        factionOrder: "unlocked",
      })
    })

    it("removes an unknown order and keeps the order when filters are cleared", () => {
      const bad = renderAt("/my-game/collection?factions=alliance")
      expect(bad.result.current.state.query.factionOrder).toBe("release")
      expect(bad.result.current.location.search).toBe("")
      bad.unmount()

      const { result } = renderAt("/my-game/collection?q=ti&factions=power")
      act(() => result.current.state.clear())
      expect(result.current.location.search).toBe("?factions=power")
    })
  })
})
