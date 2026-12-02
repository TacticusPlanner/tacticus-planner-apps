// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"

import { writePreference } from "@/shared/lib"

import {
  homeRememberedCounts,
  listSkeletonShape,
  rememberCount,
  rememberedCount,
} from "./remembered-count"

const { liveEvents, tokens } = homeRememberedCounts

afterEach(() => {
  window.localStorage.clear()
})

describe("rememberedCount", () => {
  it("falls back before Home has counted", () => {
    expect(rememberedCount(liveEvents)).toBe(2)
    expect(rememberedCount(tokens)).toBe(0)
  })

  it("returns the count Home showed last time", () => {
    rememberCount(liveEvents, 3)

    expect(rememberedCount(liveEvents)).toBe(3)
  })

  it("remembers that there was nothing to show", () => {
    rememberCount(liveEvents, 0)

    expect(rememberedCount(liveEvents)).toBe(0)
  })

  it("remembers a row of token rings", () => {
    rememberCount(tokens, 4)

    expect(rememberedCount(tokens)).toBe(4)
  })

  it("caps a long list and ignores a value it didn't write", () => {
    rememberCount(liveEvents, 40)
    expect(rememberedCount(liveEvents)).toBe(6)

    writePreference(liveEvents.preference, "lots")
    expect(rememberedCount(liveEvents)).toBe(2)
  })
})

describe("listSkeletonShape", () => {
  it("draws every row when they all fit", () => {
    expect(listSkeletonShape(2, 3)).toEqual({ rows: 2, more: false })
    expect(listSkeletonShape(3, 3)).toEqual({ rows: 3, more: false })
  })

  it("stops at the card's limit and adds Show more", () => {
    expect(listSkeletonShape(6, 3)).toEqual({ rows: 3, more: true })
  })

  it("draws a message for nothing to list", () => {
    expect(listSkeletonShape(0, 5)).toEqual({ rows: 0, more: false })
  })
})
