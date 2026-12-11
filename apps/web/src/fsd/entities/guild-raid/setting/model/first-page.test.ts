import { describe, expect, it } from "vitest"

import {
  BUILT_PAGES,
  canHidePage,
  firstPageFor,
  hiddenPagesFor,
  isBuiltPage,
  pageOfPath,
  pagePath,
  visiblePagesFor,
} from "./first-page"

const noneHidden = { officers: [], members: [] }

describe("firstPageFor", () => {
  const firstPage = { leaders: "leaderboard", members: "loops" } as const

  it("gives Leaders, Co-Leaders and Officers the Leaders setting", () => {
    const settings = { firstPage, hiddenPages: noneHidden }
    expect(firstPageFor(settings, "Leader")).toBe("leaderboard")
    expect(firstPageFor(settings, "CoLeader")).toBe("leaderboard")
    expect(firstPageFor(settings, "Officer")).toBe("leaderboard")
  })

  it("gives Members the Members setting", () => {
    expect(firstPageFor({ firstPage, hiddenPages: noneHidden }, "Member")).toBe(
      "loops"
    )
  })

  it("opens Your overview by default: Members by their setting, everyone else until Overview is built", () => {
    const defaults = {
      firstPage: { leaders: "overview", members: "yourOverview" },
      hiddenPages: { officers: [], members: ["overview"] },
    } as const

    expect(firstPageFor(defaults, "Member")).toBe("yourOverview")
    expect(firstPageFor(defaults, "Officer")).toBe("yourOverview")
    expect(firstPageFor(defaults, "Leader")).toBe("yourOverview")
    expect(isBuiltPage("tokens")).toBe(false)
    expect(isBuiltPage("performance")).toBe(true)
  })

  it("skips a first page hidden from the role", () => {
    const hiddenPages = {
      officers: ["leaderboard"],
      members: ["damage", "leaderboard", "loops", "performance"],
    } as const

    expect(firstPageFor({ firstPage, hiddenPages }, "Officer")).toBe(
      "yourOverview"
    )
    expect(firstPageFor({ firstPage, hiddenPages }, "Leader")).toBe(
      "leaderboard"
    )
    // Your overview can't be hidden, so every role keeps a page.
    expect(firstPageFor({ firstPage, hiddenPages }, "Member")).toBe(
      "yourOverview"
    )
  })
})

describe("hidden pages", () => {
  const hiddenPages = {
    officers: ["loops"],
    members: ["overview", "damage", "yourOverview", "performance"],
  } as const

  it("hides nothing from Leaders and Co-Leaders", () => {
    expect(hiddenPagesFor(hiddenPages, "Leader")).toEqual([])
    expect(visiblePagesFor(hiddenPages, "CoLeader")).toEqual([
      "yourOverview",
      "damage",
      "leaderboard",
      "loops",
      "performance",
    ])
  })

  it("hides each role group's own list, never Your overview", () => {
    expect(visiblePagesFor(hiddenPages, "Officer")).toEqual([
      "yourOverview",
      "damage",
      "leaderboard",
      "performance",
    ])
    expect(hiddenPagesFor(hiddenPages, "Member")).toEqual([
      "overview",
      "damage",
      "performance",
    ])
    expect(canHidePage("yourOverview")).toBe(false)
    expect(canHidePage("overview")).toBe(true)
  })

  it("gives Performance a row in Who sees each page, and Your overview none", () => {
    expect(BUILT_PAGES.filter(canHidePage)).toEqual([
      "damage",
      "leaderboard",
      "loops",
      "performance",
    ])
  })
})

describe("page paths", () => {
  it("maps API page ids to kebab-case paths and back", () => {
    expect(pagePath("yourOverview")).toBe("your-overview")
    expect(pagePath("performance")).toBe("performance")
    expect(pageOfPath("your-overview")).toBe("yourOverview")
    expect(pageOfPath("yourOverview")).toBeNull()
    expect(pageOfPath("tokens")).toBeNull()
    expect(pageOfPath(undefined)).toBeNull()
  })
})
