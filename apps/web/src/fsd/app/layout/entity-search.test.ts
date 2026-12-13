import { describe, expect, it } from "vitest"

import {
  factionEntities,
  factionPath,
  itemSearchPath,
  rankEntities,
  unitOfPath,
  upgradeSearchPath,
} from "./entity-search"
import type { SearchEntity } from "./entity-search"

const entity = (
  kind: SearchEntity["kind"],
  name: string,
  searchNames: string[] = []
): SearchEntity => ({
  kind,
  id: name.replaceAll(" ", ""),
  name,
  searchNames,
  to: `/x/${kind}/${name}`,
})

describe("rankEntities", () => {
  it("groups matches by kind in a fixed order, best match first", () => {
    const ranked = rankEntities(
      [
        entity("npcs", "Ragnar's Wolf"),
        entity("characters", "Grey Ragnar"),
        entity("characters", "Ragnar Blackmane"),
        entity("mows", "Galatian"),
      ],
      "ragnar"
    )

    expect(ranked.map((group) => group.kind)).toEqual(["characters", "npcs"])
    expect(ranked[0]?.entries.map(({ entity: e }) => e.name)).toEqual([
      "Ragnar Blackmane",
      "Grey Ragnar",
    ])
  })

  it("matches other names, needs two characters and lists at most five per kind", () => {
    const many = Array.from({ length: 7 }, (_, index) =>
      entity("characters", `Abaddon ${index}`)
    )

    expect(
      rankEntities(
        [entity("characters", "Marneus Calgar", ["calgar"])],
        "ca"
      )[0]?.entries[0]?.tier
    ).toBe(1)
    expect(rankEntities(many, "a")).toEqual([])
    expect(rankEntities(many, "abaddon")[0]?.entries).toHaveLength(5)
  })
})

const faction = (id: string, name: string): SearchEntity => ({
  kind: "factions",
  id,
  name,
  searchNames: [id],
  to: factionPath(id),
  factionId: id,
})
const unit = (
  kind: SearchEntity["kind"],
  name: string,
  factionId: string
): SearchEntity => ({ ...entity(kind, name), factionId })
const names = (ranked: ReturnType<typeof rankEntities>, kind: string) =>
  ranked
    .find((group) => group.kind === kind)
    ?.entries.map(({ entity: e }) => e.name)

describe("rankEntities by faction", () => {
  const blackLegionNpcs = Array.from({ length: 7 }, (_, index) =>
    unit("npcs", `Chaos Marine ${index}`, "BlackLegion")
  )
  const index = [
    faction("BlackLegion", "Black Legion"),
    faction("BlackTemplars", "Black Templars"),
    faction("Tau", "T'au Empire"),
    unit("characters", "Abaddon", "BlackLegion"),
    unit("characters", "Haarken", "BlackLegion"),
    unit("characters", "Grand Master Helbrecht", "BlackTemplars"),
    unit("characters", "Legionary Volk", "WorldEaters"),
    unit("characters", "Shadowsun", "Tau"),
    unit("mows", "Forgefiend", "BlackLegion"),
    ...blackLegionNpcs,
  ]
  it("lists every unit of the faction a query names, after the matches by name", () => {
    const ranked = rankEntities(index, "black legion")

    expect(ranked.map((group) => group.kind)).toEqual([
      "factions",
      "characters",
      "mows",
      "npcs",
    ])
    expect(names(ranked, "factions")).toEqual(["Black Legion"])
    expect(names(ranked, "characters")).toEqual(["Abaddon", "Haarken"])
    expect(names(ranked, "mows")).toEqual(["Forgefiend"])
    // Past the usual five, since the query names one faction.
    expect(names(ranked, "npcs")).toHaveLength(7)
    expect(
      ranked
        .flatMap((group) => group.entries)
        .filter(({ entity: e }) => e.kind !== "factions")
        .every(({ viaFaction }) => viaFaction)
    ).toBe(true)
  })

  it("keeps name matches first and the usual limit when the query names several factions", () => {
    const ranked = rankEntities(index, "legion")

    expect(names(ranked, "characters")).toEqual([
      "Legionary Volk",
      "Abaddon",
      "Haarken",
    ])
    expect(names(ranked, "npcs")).toHaveLength(7)

    const black = rankEntities(index, "black")
    expect(names(black, "factions")).toEqual(["Black Legion", "Black Templars"])
    expect(names(black, "characters")).toEqual([
      "Abaddon",
      "Grand Master Helbrecht",
      "Haarken",
    ])
    expect(names(black, "npcs")).toHaveLength(5)
  })

  it("finds a faction by its id and needs three characters or a word start to bring its units", () => {
    expect(names(rankEntities(index, "tau"), "characters")).toEqual([
      "Shadowsun",
    ])
    expect(names(rankEntities(index, "bl"), "factions")).toEqual([
      "Black Legion",
      "Black Templars",
    ])
    expect(names(rankEntities(index, "bl"), "characters")).toBeUndefined()
    // A substring of the name is not a faction match that brings units.
    expect(names(rankEntities(index, "emplars"), "characters")).toBeUndefined()
  })

  it("opens Library › Characters filtered to the faction", () => {
    expect(factionPath("BlackLegion")).toBe(
      "/library/characters?faction=BlackLegion"
    )
  })
})

describe("factionEntities", () => {
  it("lists each faction its units fight for, with their counts, and leaves out objects", () => {
    const factions = factionEntities(
      [
        unit("characters", "Abaddon", "BlackLegion"),
        unit("characters", "Haarken", "BlackLegion"),
        unit("npcs", "Havoc", "BlackLegion"),
        unit("npcs", "Barricade", "Objects"),
        unit("raidBosses", "Ghazghkull", "Orks"),
        unit("characters", "Morvenn Vahl", "Sisterhood"),
      ],
      (id, fallback) => (id === "Sisterhood" ? "Adepta Sororitas" : fallback),
      (kind, count) => `${count} ${kind}`
    )

    expect(
      factions.map(({ id, name, searchNames, to, description }) => ({
        id,
        name,
        searchNames,
        to,
        description,
      }))
    ).toEqual([
      {
        id: "BlackLegion",
        name: "Black Legion",
        searchNames: ["Black Legion", "BlackLegion"],
        to: "/library/characters?faction=BlackLegion",
        description: "2 characters · 1 npcs",
      },
      {
        id: "Sisterhood",
        name: "Adepta Sororitas",
        searchNames: ["Sisterhood"],
        to: "/library/characters?faction=Sisterhood",
        description: "1 characters",
      },
    ])
    expect(factions.every(({ iconSrc }) => typeof iconSrc === "string")).toBe(
      true
    )
  })
})

describe("unitOfPath", () => {
  it("finds the character or Machine of War whose page is open, never another kind", () => {
    const calgar = entity("characters", "Calgar")
    const boss = entity("raidBosses", "Belisarius")

    expect(unitOfPath([calgar, boss], calgar.to)).toBe(calgar)
    expect(unitOfPath([calgar, boss], boss.to)).toBeUndefined()
  })
})

describe("item and upgrade results", () => {
  it("open their list searched for the name, items in the Library when signed out", () => {
    expect(itemSearchPath("Bolt Pistol", true)).toBe(
      "/my-game/items/pieces?q=Bolt+Pistol"
    )
    expect(itemSearchPath("Bolt Pistol", false)).toBe(
      "/library/items?q=Bolt+Pistol"
    )
    expect(upgradeSearchPath("Lasgun & Scope", "upgDmgC001", true)).toBe(
      "/my-game/inventory/upgrades?q=Lasgun+%26+Scope"
    )
    expect(upgradeSearchPath("Lasgun & Scope", "upgDmgC001", false)).toBe(
      "/library/upgrades?material=upgDmgC001"
    )
  })

  it("list after the unit and event groups", () => {
    const ranked = rankEntities(
      [
        entity("upgrades", "Bolt Shells"),
        entity("items", "Bolt Pistol"),
        entity("characters", "Boltor"),
      ],
      "bolt"
    )
    expect(ranked.map((group) => group.kind)).toEqual([
      "characters",
      "items",
      "upgrades",
    ])
  })
})
