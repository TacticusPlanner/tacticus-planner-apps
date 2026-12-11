import { describe, expect, it } from "vitest"

import { isGameFileStale } from "./link-file-age"

const now = Date.parse("2026-12-11T12:00:00Z")

describe("isGameFileStale", () => {
  it("is stale only after a day", () => {
    expect(isGameFileStale("2026-12-10T11:59:00Z", now)).toBe(true)
    expect(isGameFileStale("2026-12-10T12:01:00Z", now)).toBe(false)
  })

  it("is not stale when the time is unknown", () => {
    expect(isGameFileStale(null, now)).toBe(false)
    expect(isGameFileStale("not a date", now)).toBe(false)
  })
})
