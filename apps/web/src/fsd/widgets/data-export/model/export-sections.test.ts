import { describe, expect, it } from "vitest"

import {
  effectiveSections,
  exportSections,
  isExportFormat,
  isSectionAvailable,
  parseStoredSections,
  toggleSection,
} from "./export-sections"

describe("isSectionAvailable", () => {
  it("needs a synced roster for the roster sections only", () => {
    expect(isSectionAvailable("collection", false)).toBe(false)
    expect(isSectionAvailable("inventory", false)).toBe(false)
    expect(isSectionAvailable("campaignProgress", false)).toBe(false)
    expect(isSectionAvailable("goals", false)).toBe(true)
    expect(isSectionAvailable("collection", true)).toBe(true)
  })
})

describe("effectiveSections", () => {
  it("drops roster sections without a roster and keeps dialog order", () => {
    expect(effectiveSections(["teams", "collection", "goals"], false)).toEqual([
      "goals",
      "teams",
    ])
    expect(effectiveSections(["teams", "collection"], true)).toEqual([
      "collection",
      "teams",
    ])
  })
})

describe("parseStoredSections", () => {
  it("falls back to every section when nothing valid is stored", () => {
    expect(parseStoredSections(undefined)).toEqual([...exportSections])
    expect(parseStoredSections("goals")).toEqual([...exportSections])
  })

  it("keeps known keys once, in dialog order", () => {
    expect(parseStoredSections(["teams", "bogus", "goals", "teams"])).toEqual([
      "goals",
      "teams",
    ])
    expect(parseStoredSections([])).toEqual([])
  })
})

describe("toggleSection", () => {
  it("adds and removes a section in dialog order", () => {
    expect(toggleSection(["teams"], "collection", true)).toEqual([
      "collection",
      "teams",
    ])
    expect(toggleSection(["collection", "teams"], "teams", false)).toEqual([
      "collection",
    ])
  })
})

describe("isExportFormat", () => {
  it("accepts json and csv only", () => {
    expect(isExportFormat("json")).toBe(true)
    expect(isExportFormat("csv")).toBe(true)
    expect(isExportFormat("xlsx")).toBe(false)
  })
})
