import { describe, expect, it } from "vitest"

import {
  expandLane,
  parseCollapsedLanes,
  toggleCollapsedLane,
} from "./event-board-collapse"

describe("Event board collapsed lanes", () => {
  it("reads only known lanes, in lane order", () => {
    expect(parseCollapsedLanes(["gamma", "x", "alpha"])).toEqual([
      "alpha",
      "gamma",
    ])
    expect(parseCollapsedLanes("alpha")).toEqual([])
    expect(parseCollapsedLanes(undefined)).toEqual([])
  })

  it("toggles one lane, keeping lane order", () => {
    expect(toggleCollapsedLane(["gamma"], "alpha")).toEqual(["alpha", "gamma"])
    expect(toggleCollapsedLane(["alpha", "gamma"], "alpha")).toEqual(["gamma"])
  })

  it("expands a lane only when it is collapsed", () => {
    const collapsed = ["beta"] as const
    expect(expandLane(collapsed, "alpha")).toBe(collapsed)
    expect(expandLane(collapsed, "beta")).toEqual([])
  })
})
