import { describe, expect, it } from "vitest"

import { exportFileName, fileNameSlug, localDateStamp } from "./export-file"

describe("fileNameSlug", () => {
  it("keeps lowercase letters and digits joined by hyphens", () => {
    expect(fileNameSlug("Lord Inquisitor #42")).toBe("lord-inquisitor-42")
    expect(fileNameSlug("  --Már_ius--  ")).toBe("mar-ius")
  })

  it('falls back to "player" when nothing is left', () => {
    expect(fileNameSlug("帝皇")).toBe("player")
    expect(fileNameSlug("")).toBe("player")
    expect(fileNameSlug(null)).toBe("player")
  })
})

describe("exportFileName", () => {
  const date = new Date(2026, 11, 4, 23, 30)

  it("uses the local calendar date", () => {
    expect(localDateStamp(date)).toBe("2026-12-04")
  })

  it("names the file after the player and the date", () => {
    expect(
      exportFileName({ displayName: "Space Wolf", date, extension: "json" })
    ).toBe("tacticus-planner-space-wolf-2026-12-04.json")
  })

  it("adds the table name for a single-table export", () => {
    expect(
      exportFileName({
        displayName: "Space Wolf",
        date,
        extension: "csv",
        table: "teams",
      })
    ).toBe("tacticus-planner-space-wolf-2026-12-04-teams.csv")
  })
})
