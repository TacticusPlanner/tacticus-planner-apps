import { describe, expect, it } from "vitest"

import { isV2SurveyOpen, V2_SURVEY_ENDS_AT_MS } from "./v2-survey"

describe("isV2SurveyOpen", () => {
  it("closes at 2026-12-06 23:59 UTC", () => {
    expect(V2_SURVEY_ENDS_AT_MS).toBe(Date.UTC(2026, 11, 6, 23, 59))
  })

  it("is open before the end and closed from it on", () => {
    expect(isV2SurveyOpen(V2_SURVEY_ENDS_AT_MS - 1)).toBe(true)
    expect(isV2SurveyOpen(V2_SURVEY_ENDS_AT_MS)).toBe(false)
    expect(isV2SurveyOpen(V2_SURVEY_ENDS_AT_MS + 60_000)).toBe(false)
  })
})
