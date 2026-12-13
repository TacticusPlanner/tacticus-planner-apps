import { describe, expect, it } from "vitest"

import { sharedRosterPath, sharedRosterUrl } from "./share-url"

describe("shared roster links", () => {
  it("puts the token in the app path", () => {
    expect(sharedRosterPath("AbC-_123")).toBe("/shared/roster/AbC-_123")
  })

  it("builds the full link on the given origin", () => {
    expect(sharedRosterUrl("tok", "https://tacticusplanner.app")).toBe(
      "https://tacticusplanner.app/shared/roster/tok"
    )
  })

  it("escapes a token that is not URL-safe", () => {
    expect(sharedRosterPath("a/b")).toBe("/shared/roster/a%2Fb")
  })
})
