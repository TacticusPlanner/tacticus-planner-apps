import { describe, expect, it } from "vitest"

import {
  holdOrder,
  parseTeamSort,
  sortTeamCards,
  teamRunOrder,
} from "./team-sort"

type Card = Parameters<typeof sortTeamCards>[0][number]

const card = (id: string, over: Partial<Card> = {}): Card => ({
  id,
  incomplete: false,
  displayedDepth: 5,
  expectedBattleClears: 5,
  pointsLeft: 100,
  coverage: [],
  estimate: null,
  sortOrder: 0,
  ...over,
})

const ids = (cards: readonly Card[]) => cards.map((entry) => entry.id)

describe("sortTeamCards", () => {
  const a = card("a", { sortOrder: 0, pointsLeft: 50, displayedDepth: 9 })
  const b = card("b", {
    sortOrder: 1,
    pointsLeft: 300,
    displayedDepth: 4,
    coverage: [
      { index: 0, derived: true, points: 1, clearedThrough: false },
      { index: 1, derived: true, points: 1, clearedThrough: false },
    ],
  })
  const c = card("c", { sortOrder: 2, incomplete: true, pointsLeft: 999 })

  it("plays Run order: the first token's position, unplayed teams after, incomplete last", () => {
    const order = teamRunOrder([
      { teamId: "b" },
      { teamId: "a" },
      { teamId: "b" },
    ])
    expect(order.get("b")).toBe(0)
    expect(order.get("a")).toBe(1)
    expect(ids(sortTeamCards([a, b, c], "run", order, 18))).toEqual([
      "b",
      "a",
      "c",
    ])
    // Without a token plan the stored order stands.
    expect(ids(sortTeamCards([b, c, a], "run", undefined, 18))).toEqual([
      "a",
      "b",
      "c",
    ])
  })

  it("sorts by points, depth and objectives, keeping an incomplete team last", () => {
    expect(ids(sortTeamCards([a, b, c], "points", undefined, 18))).toEqual([
      "b",
      "a",
      "c",
    ])
    expect(ids(sortTeamCards([b, a, c], "depth", undefined, 18))).toEqual([
      "a",
      "b",
      "c",
    ])
    expect(ids(sortTeamCards([a, b, c], "objectives", undefined, 18))).toEqual([
      "b",
      "a",
      "c",
    ])
  })

  it("puts the shortest depth first under Weakest first", () => {
    expect(ids(sortTeamCards([a, b], "weakest", undefined, 18))).toEqual([
      "b",
      "a",
    ])
  })

  it("puts a team that can't clear battle 1 before a team close to its next battle", () => {
    const close = card("close", {
      displayedDepth: 17,
      expectedBattleClears: null,
      estimate: { shortfallToNextPct: 3 } as Card["estimate"],
    })
    const none = card("none", { displayedDepth: 0, sortOrder: 1 })
    expect(ids(sortTeamCards([close, none], "weakest", undefined, 18))).toEqual(
      ["none", "close"]
    )
  })
})

describe("parseTeamSort", () => {
  it("reads a stored sort and falls back to Run order", () => {
    expect(parseTeamSort("depth")).toBe("depth")
    expect(parseTeamSort("drag")).toBe("run")
    expect(parseTeamSort(undefined)).toBe("run")
  })
})

describe("holdOrder", () => {
  it("keeps the held order while the lane holds the same teams", () => {
    const cards = [{ id: "a" }, { id: "b" }, { id: "c" }]
    expect(holdOrder(cards, ["c", "a", "b"])?.map((entry) => entry.id)).toEqual(
      ["c", "a", "b"]
    )
  })

  it("lets the sort apply again once a team is added or deleted", () => {
    expect(holdOrder([{ id: "a" }, { id: "b" }], ["a"])).toBeNull()
    expect(holdOrder([{ id: "a" }, { id: "b" }], ["a", "x"])).toBeNull()
  })
})
