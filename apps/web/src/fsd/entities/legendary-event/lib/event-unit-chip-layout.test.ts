import { describe, expect, it } from "vitest"

import { eventUnitChipLayout } from "./event-unit-chip-layout"

describe("eventUnitChipLayout", () => {
  it("shows a board column's chips as tiles", () => {
    expect(eventUnitChipLayout({ fill: true, showName: true })).toEqual({
      kind: "tile",
    })
  })

  it("puts content-sized chips (team and token cards) in a row", () => {
    expect(eventUnitChipLayout({ fill: false, showName: true })).toEqual({
      kind: "row",
    })
  })

  it("stacks a chip that shows no name (the team picker)", () => {
    expect(eventUnitChipLayout({ fill: true, showName: false })).toEqual({
      kind: "stack",
    })
    expect(eventUnitChipLayout({ fill: false, showName: false })).toEqual({
      kind: "stack",
    })
  })

  it("gives the team editor's unit rows the pick layout, with or without the name", () => {
    expect(
      eventUnitChipLayout({ fill: true, showName: true, pick: true })
    ).toEqual({ kind: "pick" })
    expect(
      eventUnitChipLayout({ fill: true, showName: false, pick: true })
    ).toEqual({ kind: "pick" })
  })
})
