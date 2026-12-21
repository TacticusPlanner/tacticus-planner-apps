import { describe, expect, it } from "vitest"

import {
  battleRuns,
  battlesLeft,
  compactBattleRuns,
  formatBattleRuns,
  splitClearedBattles,
} from "./battle-runs"

describe("battleRuns", () => {
  it("groups consecutive battles, sorted and without repeats", () => {
    expect(battleRuns([12, 4, 5, 5, 1])).toEqual([
      { from: 1, to: 1 },
      { from: 4, to: 5 },
      { from: 12, to: 12 },
    ])
    expect(battleRuns([])).toEqual([])
  })
})

describe("formatBattleRuns", () => {
  it("writes single battles and ranges", () => {
    expect(formatBattleRuns(battleRuns([1, 2, 3, 5, 6, 7, 8, 9, 10, 11]))).toBe(
      "1–3, 5–11"
    )
    expect(formatBattleRuns(battleRuns([4]))).toBe("4")
  })
})

describe("battlesLeft", () => {
  it("skips the contiguous cleared battles and the ones cleared after a gap", () => {
    expect(battlesLeft(3, [5, 6, 7, 8, 9, 10, 11], 12)).toEqual([4, 12])
    expect(battlesLeft(7, [], 10)).toEqual([8, 9, 10])
    expect(battlesLeft(10, [], 8)).toEqual([])
  })
})

describe("splitClearedBattles", () => {
  it("splits the cleared battles at the first gap", () => {
    expect(splitClearedBattles([1, 2, 3, 5, 6])).toEqual({
      clearedThrough: 3,
      clearedAfterGap: [5, 6],
    })
    expect(splitClearedBattles([2, 3])).toEqual({
      clearedThrough: 0,
      clearedAfterGap: [2, 3],
    })
    expect(splitClearedBattles([1, 2])).toEqual({
      clearedThrough: 2,
      clearedAfterGap: [],
    })
  })
})

describe("compactBattleRuns", () => {
  it("shows up to two runs, else the first and how many battles follow", () => {
    expect(compactBattleRuns(battleRuns([4, 12]))).toEqual({
      shown: "4, 12",
      more: 0,
    })
    expect(compactBattleRuns(battleRuns([4, 8, 9, 12]))).toEqual({
      shown: "4",
      more: 3,
    })
  })
})
