import { describe, expect, it } from "vitest"

import { draftDepthPill } from "./clear-depth-display"

describe("draftDepthPill (create team tray, feedback Dec 10)", () => {
  it("is unset without a depth or an estimate", () => {
    expect(draftDepthPill({ kind: "unset" }, 3)).toEqual({ kind: "unset" })
  })

  it("starts after the battles already cleared, marking an estimate", () => {
    expect(draftDepthPill({ kind: "estimate", depth: 8 }, 0)).toEqual({
      kind: "range",
      from: 1,
      to: 8,
      estimated: true,
    })
    expect(draftDepthPill({ kind: "manual", depth: 8 }, 3)).toEqual({
      kind: "range",
      from: 4,
      to: 8,
      estimated: false,
    })
  })

  it("says cleared when the depth adds nothing past the cleared battles", () => {
    expect(draftDepthPill({ kind: "manual", depth: 3 }, 5)).toEqual({
      kind: "done",
      cleared: 5,
    })
  })

  it("says none when the team clears no battle and none are cleared", () => {
    expect(draftDepthPill({ kind: "estimate", depth: 0 }, 0)).toEqual({
      kind: "none",
      estimated: true,
    })
  })
})
