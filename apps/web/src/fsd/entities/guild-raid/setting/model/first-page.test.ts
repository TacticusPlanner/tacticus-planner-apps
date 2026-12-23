import { describe, expect, it } from "vitest"

import {
  BUILT_PAGES,
  canHidePage,
  firstPageFor,
  hiddenPagesFor,
  isBuiltPage,
  isSeasonlessPage,
  pageOfPath,
  pagePath,
  seasonlessControls,
  visiblePagesFor,
} from "./first-page"
import type { GuildRaidPage } from "../api/guild-raid-settings.api"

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

  it("opens Overview for leaders and Your overview for Members by default", () => {
    const defaults = {
      firstPage: { leaders: "overview", members: "yourOverview" },
      hiddenPages: { officers: [], members: ["overview"] },
    } as const

    expect(firstPageFor(defaults, "Member")).toBe("yourOverview")
    expect(firstPageFor(defaults, "Officer")).toBe("overview")
    expect(firstPageFor(defaults, "Leader")).toBe("overview")
  })

  it("opens Your overview for a Member when Overview is set but hidden from Members", () => {
    const settings = {
      firstPage: { leaders: "overview", members: "overview" },
      hiddenPages: { officers: [], members: ["overview"] },
    } as const
    expect(firstPageFor(settings, "Member")).toBe("yourOverview")
  })

  it("sends an Officer from a hidden page to Overview, their first visible one", () => {
    const settings = {
      firstPage: { leaders: "damage", members: "yourOverview" },
      hiddenPages: { officers: ["damage"], members: [] },
    } as const
    expect(firstPageFor(settings, "Officer")).toBe("overview")
  })

  it("falls back to the first visible page for a page this version does not know", () => {
    const unknown = "scores" as unknown as GuildRaidPage
    expect(isBuiltPage(unknown)).toBe(false)
    expect(
      firstPageFor(
        {
          firstPage: { leaders: unknown, members: unknown },
          hiddenPages: { officers: [], members: ["overview"] },
        },
        "Member"
      )
    ).toBe("yourOverview")
  })

  it("opens Tokens for an Officer when the Leaders setting is Tokens", () => {
    const settings = {
      firstPage: { leaders: "tokens", members: "yourOverview" },
      hiddenPages: noneHidden,
    } as const
    expect(firstPageFor(settings, "Officer")).toBe("tokens")
  })

  it("opens Your overview for a Member when Tokens is set but hidden from Members", () => {
    const settings = {
      firstPage: { leaders: "overview", members: "tokens" },
      hiddenPages: { officers: [], members: ["overview", "tokens"] },
    } as const
    expect(firstPageFor(settings, "Member")).toBe("yourOverview")
  })

  it("skips a first page hidden from the role", () => {
    const hiddenPages = {
      officers: ["leaderboard"],
      members: ["overview", "damage", "leaderboard", "loops", "performance"],
    } as const

    expect(firstPageFor({ firstPage, hiddenPages }, "Officer")).toBe("overview")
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
      "overview",
      "yourOverview",
      "damage",
      "leaderboard",
      "loops",
      "performance",
      "history",
      "tokens",
    ])
  })

  it("hides each role group's own list, never Your overview", () => {
    expect(visiblePagesFor(hiddenPages, "Officer")).toEqual([
      "overview",
      "yourOverview",
      "damage",
      "leaderboard",
      "performance",
      "history",
      "tokens",
    ])
    expect(hiddenPagesFor(hiddenPages, "Member")).toEqual([
      "overview",
      "damage",
      "performance",
    ])
    expect(canHidePage("yourOverview")).toBe(false)
    expect(canHidePage("overview")).toBe(true)
  })

  it("gives every page but Your overview a row in Who sees each page", () => {
    expect(BUILT_PAGES.filter(canHidePage)).toEqual([
      "overview",
      "damage",
      "leaderboard",
      "loops",
      "performance",
      "history",
      "tokens",
    ])
  })
})

describe("page paths", () => {
  it("maps API page ids to kebab-case paths and back", () => {
    expect(pagePath("yourOverview")).toBe("your-overview")
    expect(pagePath("performance")).toBe("performance")
    expect(pageOfPath("your-overview")).toBe("yourOverview")
    expect(pageOfPath("yourOverview")).toBeNull()
    expect(pageOfPath("tokens")).toBe("tokens")
    // The API knows this page, but the app shows readiness on the Overview.
    expect(pageOfPath("readiness")).toBeNull()
    expect(pageOfPath("scores")).toBeNull()
    expect(pageOfPath(undefined)).toBeNull()
  })
})

describe("seasonless pages", () => {
  it("says which controls a page with its own read uses", () => {
    expect(BUILT_PAGES.filter(isSeasonlessPage)).toEqual([
      "overview",
      "history",
      "tokens",
    ])
    expect(seasonlessControls("tokens")).toEqual({
      season: "last12",
      filters: false,
    })
    expect(seasonlessControls("history")).toEqual({
      season: "last12",
      filters: true,
    })
    expect(seasonlessControls("overview")).toEqual({
      season: "live",
      filters: false,
    })
    expect(isSeasonlessPage("damage")).toBe(false)
    expect(isSeasonlessPage(null)).toBe(false)
  })
})
