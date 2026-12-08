import { describe, expect, it } from "vitest"

import { showsFooterSummary } from "./plan-summary.model"

describe("showsFooterSummary", () => {
  it("shows the phone footer summary on every step before Review", () => {
    expect(showsFooterSummary(false, { tooAmbitious: false })).toBe(true)
    expect(showsFooterSummary(false, null)).toBe(true)
  })

  it("leaves it out on Review while the target is reachable", () => {
    expect(showsFooterSummary(true, { tooAmbitious: false })).toBe(false)
    expect(showsFooterSummary(true, null)).toBe(false)
  })

  it("keeps it on Review while the target is out of reach, for the warning and Change target", () => {
    expect(showsFooterSummary(true, { tooAmbitious: true })).toBe(true)
  })
})
