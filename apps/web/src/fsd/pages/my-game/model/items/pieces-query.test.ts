import { describe, expect, it } from "vitest"

import { testItem } from "./items-fixtures"
import { withUnownedItems } from "./owned-items"
import type { CatalogItem, OwnedPiece } from "./owned-items"
import {
  DEFAULT_PIECES_QUERY,
  activePiecesFilterCount,
  factionFilterOptions,
  filterPieces,
  groupPieces,
  itemCharacterIndex,
  itemFactions,
  piecesQueryNarrows,
  readPiecesQuery,
  writePiecesQuery,
} from "./pieces-query"
import type { PiecesCharacterIndex } from "./pieces-query"

const piece = (item: CatalogItem, spare = 0, worn = 0): OwnedPiece => ({
  item,
  levels: [
    { level: 1, spare, wearers: Array.from({ length: worn }, () => "x") },
  ],
  spare,
  worn,
})

const characters: PiecesCharacterIndex = new Map([
  [
    "ultraTitus",
    { faction: "Ultramarines", eligible: new Set(["crit", "relic"]) },
  ],
  ["orksWarboss", { faction: "Orks", eligible: new Set(["block"]) }],
])

const crit = testItem("crit", {
  name: "Power Sword",
  rarity: "Epic",
  allowedFactions: ["Ultramarines", "Orks"],
})
const block = testItem("block", {
  name: "Storm Shield",
  type: "I_Block",
  rarity: "Legendary",
  allowedFactions: ["Orks"],
})
const relic = testItem("relic", {
  name: "Relic Blade",
  rarity: "Mythic",
  isRelic: true,
  allowedUnits: ["ultraTitus"],
})
const pieces = [piece(crit, 2), piece(block, 0, 1), piece(relic, 1)]

const filter = (patch: Partial<typeof DEFAULT_PIECES_QUERY>) =>
  filterPieces(
    pieces,
    { ...DEFAULT_PIECES_QUERY, ...patch },
    {
      nameOf: (item) => item.name,
      characters,
      locale: "en",
    }
  ).map(({ item }) => item.id)

describe("readPiecesQuery / writePiecesQuery", () => {
  it("reads the defaults from an empty URL", () => {
    expect(readPiecesQuery(new URLSearchParams())).toEqual(DEFAULT_PIECES_QUERY)
  })

  it("round-trips a query and leaves defaults and other parameters out", () => {
    const params = writePiecesQuery(new URLSearchParams("tour=1"), {
      q: "sword",
      rarity: ["Epic", "Mythic"],
      slot: ["I_Crit"],
      spares: true,
      owned: true,
      relic: false,
      layout: "cards",
      group: "rarity",
      piece: "crit",
    })
    expect(params.toString()).toBe(
      "tour=1&q=sword&rarity=Epic%2CMythic&slot=I_Crit&spares=1&owned=1&group=rarity&piece=crit"
    )
    expect(readPiecesQuery(params)).toEqual({
      ...DEFAULT_PIECES_QUERY,
      q: "sword",
      rarity: ["Epic", "Mythic"],
      slot: ["I_Crit"],
      spares: true,
      owned: true,
      group: "rarity",
      piece: "crit",
    })
    expect(writePiecesQuery(params, { piece: null }).has("piece")).toBe(false)
  })

  it("drops values it doesn't know", () => {
    expect(
      readPiecesQuery(
        new URLSearchParams("rarity=Epic,Shiny&slot=I_Hat&layout=list&group=x")
      )
    ).toEqual({ ...DEFAULT_PIECES_QUERY, rarity: ["Epic"] })
  })
})

describe("filter counts", () => {
  it("counts the panel's fields and switches, and narrows on the search too", () => {
    const query = {
      ...DEFAULT_PIECES_QUERY,
      rarity: ["Epic" as const],
      faction: ["Orks"],
    }
    expect(activePiecesFilterCount(query)).toBe(2)
    expect(
      activePiecesFilterCount({ ...query, spares: true, relic: true })
    ).toBe(4)
    expect(piecesQueryNarrows(DEFAULT_PIECES_QUERY)).toBe(false)
    expect(piecesQueryNarrows({ ...DEFAULT_PIECES_QUERY, spares: true })).toBe(
      true
    )
    expect(piecesQueryNarrows({ ...DEFAULT_PIECES_QUERY, q: "  " })).toBe(false)
  })
})

describe("itemFactions", () => {
  it("takes the item's factions, or those of the characters a relic is for", () => {
    expect(itemFactions(block, characters)).toEqual(["Orks"])
    expect(itemFactions(relic, characters)).toEqual(["Ultramarines"])
  })

  it("finds the faction of a relic's character the player doesn't own in the catalog", () => {
    const index = itemCharacterIndex(
      [],
      [{ id: "ultraTitus", faction: "Ultramarines" }]
    )
    expect(itemFactions(relic, index)).toEqual(["Ultramarines"])
    expect(index.get("ultraTitus")?.eligible.size).toBe(0)
    expect(itemFactions(relic, itemCharacterIndex([]))).toEqual([])
  })
})

describe("factionFilterOptions", () => {
  it("names each owned faction once, in name order", () => {
    expect(
      factionFilterOptions(
        [{ faction: "Orks" }, { faction: "Ultramarines" }, { faction: "Orks" }],
        (id) => (id === "Orks" ? "Zz Orks" : id),
        "en"
      )
    ).toEqual([
      { id: "Ultramarines", name: "Ultramarines" },
      { id: "Orks", name: "Zz Orks" },
    ])
  })
})

describe("withUnownedItems", () => {
  it("adds catalog items not owned once, after the owned ones", () => {
    const unowned = testItem("unowned", { name: "Bolt Pistol" })
    const all = withUnownedItems(
      pieces,
      new Map([
        [crit.id, crit],
        ["unowned", unowned],
      ])
    )
    expect(all.map(({ item }) => item.id)).toEqual([
      "crit",
      "block",
      "relic",
      "unowned",
    ])
    expect(all[0]).toBe(pieces[0])
    expect(all[3]).toEqual({ item: unowned, levels: [], spare: 0, worn: 0 })
    expect(withUnownedItems([], new Map([["unowned", unowned]]))).toHaveLength(
      1
    )
    expect(withUnownedItems(pieces, new Map())).toEqual(pieces)
  })
})

describe("filterPieces", () => {
  it("matches the displayed name, ignoring case", () => {
    expect(filter({ q: "SHIELD" })).toEqual(["block"])
  })

  it("keeps owned only: held or worn", () => {
    const unowned = testItem("unowned", { name: "Bolt Pistol" })
    const all = [
      ...pieces,
      ...withUnownedItems(pieces, new Map([["unowned", unowned]])).slice(
        pieces.length
      ),
    ]
    const shown = (owned: boolean) =>
      filterPieces(
        all,
        { ...DEFAULT_PIECES_QUERY, owned },
        { nameOf: (item) => item.name, characters, locale: "en" }
      ).map(({ item }) => item.id)
    expect(shown(false)).toContain("unowned")
    expect(shown(true)).toEqual(["relic", "crit", "block"])
  })

  it("keeps spares only and relics only", () => {
    expect(filter({ spares: true })).toEqual(["relic", "crit"])
    expect(filter({ relic: true })).toEqual(["relic"])
  })

  it("filters by rarity, slot, faction and character", () => {
    expect(filter({ rarity: ["Legendary", "Mythic"] })).toEqual([
      "relic",
      "block",
    ])
    expect(filter({ slot: ["I_Block"] })).toEqual(["block"])
    expect(filter({ faction: ["Ultramarines"] })).toEqual(["relic", "crit"])
    expect(filter({ character: ["orksWarboss"] })).toEqual(["block"])
  })
})

describe("filterPieces order", () => {
  it("orders by the displayed name within a slot and rarity", () => {
    const alpha = testItem("alpha", { name: "Alpha" })
    const beta = testItem("beta", { name: "Beta" })
    const shown = filterPieces(
      [piece(alpha), piece(beta)],
      DEFAULT_PIECES_QUERY,
      {
        nameOf: (item) => (item.id === "alpha" ? "Zeta" : "Beta"),
        characters,
        locale: "en",
      }
    )
    expect(shown.map(({ item }) => item.id)).toEqual(["beta", "alpha"])
  })
})

describe("groupPieces", () => {
  it("groups by slot in slot order, and by rarity with relics above Mythic", () => {
    const mythic = testItem("mythicCrit", { rarity: "Mythic" })
    expect(groupPieces(pieces, "slot").map((group) => group.key)).toEqual([
      "I_Crit",
      "I_Block",
    ])
    expect(groupPieces(pieces, "rarity").map((group) => group.key)).toEqual([
      "relic",
      "Legendary",
      "Epic",
    ])
    expect(
      groupPieces([...pieces, piece(mythic, 1)], "rarity").map((group) => [
        group.key,
        group.pieces.map(({ item }) => item.id),
      ])
    ).toEqual([
      ["relic", ["relic"]],
      ["Mythic", ["mythicCrit"]],
      ["Legendary", ["block"]],
      ["Epic", ["crit"]],
    ])
    expect(groupPieces(pieces, "none")).toEqual([{ key: "all", pieces }])
    expect(groupPieces([], "none")).toEqual([])
  })
})
