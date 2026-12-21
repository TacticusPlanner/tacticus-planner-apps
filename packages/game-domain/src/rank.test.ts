import { describe, expect, it } from "vitest"

import {
  isAdamantineRank,
  isPredictedRank,
  isRank,
  lastRank,
  rankOrder,
} from "./rank"

describe("isAdamantineRank", () => {
  it("recognizes current Adamantine ranks", () => {
    expect(isAdamantineRank("Adamantine1")).toBe(true)
    expect(isAdamantineRank("Adamantine2")).toBe(true)
    expect(isAdamantineRank("Adamantine3")).toBe(true)
    expect(isAdamantineRank("Stone1")).toBe(false)
  })
})

describe("lastRank", () => {
  it("ends the ladder at Adamantine3", () => {
    expect(lastRank).toBe("Adamantine3")
    expect(rankOrder).toHaveLength(21)
    expect(isRank("Adamantine3")).toBe(true)
  })
})

describe("isPredictedRank", () => {
  it("marks only ranks above the highest released rank", () => {
    expect(isPredictedRank("Adamantine2")).toBe(false)
    expect(isPredictedRank("Adamantine3")).toBe(true)
  })
})
