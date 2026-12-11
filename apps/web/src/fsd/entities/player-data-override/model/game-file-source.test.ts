import { describe, expect, it } from "vitest"

import { gameFileSyncedAt } from "./game-file-source"

const section = {
  name: "incursion",
  fileWrittenAt: "2026-12-10T11:00:00Z",
  syncedAt: "2026-12-10T10:00:00Z",
}

const state = {
  syncedAt: "2026-12-10T12:00:00Z",
  source: "link",
  sections: [section],
}

describe("gameFileSyncedAt", () => {
  it("gives when the last sync wrote the section", () => {
    expect(gameFileSyncedAt(state, "incursion")).toBe(
      Date.parse("2026-12-10T10:00:00Z")
    )
  })

  it("gives null for a section the sync never wrote, or no sync", () => {
    expect(gameFileSyncedAt(state, "onslaught")).toBeNull()
    expect(gameFileSyncedAt(null, "incursion")).toBeNull()
    expect(gameFileSyncedAt(undefined, "incursion")).toBeNull()
  })

  it("gives null for an unreadable time", () => {
    expect(
      gameFileSyncedAt(
        {
          ...state,
          sections: [{ ...section, syncedAt: "not a time" }],
        },
        "incursion"
      )
    ).toBeNull()
  })
})
