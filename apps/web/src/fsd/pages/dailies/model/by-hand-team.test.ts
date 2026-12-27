import { describe, expect, it } from "vitest"
import { unitIdSchema } from "@workspace/game-domain/schemas"

import { bestTeamWithin } from "./by-hand-team"
import type { ByHandCandidate } from "./by-hand-team"

const unit = (id: string, power: number, multiplier = 1): ByHandCandidate => ({
  id: unitIdSchema.parse(id),
  power,
  multiplier,
})
const even = () => 1
const ids = (team: readonly ByHandCandidate[]) =>
  team.map(({ id }) => id).toSorted((a, b) => a.localeCompare(b))

describe("bestTeamWithin", () => {
  it("fills the power limit without passing it", () => {
    const team = bestTeamWithin(
      100,
      3,
      [unit("a", 90), unit("b", 50), unit("c", 30), unit("d", 20)],
      even
    )
    expect(ids(team)).toEqual(["b", "c", "d"])
  })

  it("prefers the characters whose power counts most", () => {
    const team = bestTeamWithin(
      100,
      2,
      [unit("a", 50), unit("b", 50), unit("c", 40, 2), unit("d", 40, 2)],
      even
    )
    expect(ids(team)).toEqual(["c", "d"])
  })

  it("prefers an even team when one strong member weighs it down", () => {
    const pool = [unit("a", 95), unit("b", 30), unit("c", 30), unit("d", 30)]
    expect(ids(bestTeamWithin(100, 3, pool, even))).toEqual(["a"])
    expect(ids(bestTeamWithin(100, 3, pool, (share) => 1 - share))).toEqual([
      "b",
      "c",
      "d",
    ])
  })

  it("is empty when nobody fits", () => {
    expect(bestTeamWithin(10, 3, [unit("a", 90)], even)).toEqual([])
    expect(bestTeamWithin(10, 3, [], even)).toEqual([])
  })
})
