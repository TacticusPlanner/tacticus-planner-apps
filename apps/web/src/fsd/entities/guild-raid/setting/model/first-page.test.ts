import { describe, expect, it } from "vitest"

import {
  canHidePage,
  firstPageFor,
  hiddenPagesFor,
  isBuiltPage,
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

  it("opens the first visible page for a page the app has not built yet", () => {
    const defaults = {
      firstPage: { leaders: "overview", members: "yourOverview" },
      hiddenPages: { officers: [], members: ["damage"] },
    } as const

    expect(firstPageFor(defaults, "Leader")).toBe("damage")
    expect(firstPageFor(defaults, "Member")).toBe("leaderboard")
    expect(isBuiltPage("tokens")).toBe(false)
    expect(isBuiltPage("loops")).toBe(true)
  })

  it("skips a first page hidden from the role, and opens none when every page is", () => {
    const hiddenPages = {
      officers: ["leaderboard"],
      members: ["damage", "leaderboard", "loops"],
    } as const

    expect(firstPageFor({ firstPage, hiddenPages }, "Officer")).toBe("damage")
    expect(firstPageFor({ firstPage, hiddenPages }, "Leader")).toBe(
      "leaderboard"
    )
    expect(firstPageFor({ firstPage, hiddenPages }, "Member")).toBeNull()
  })
})

describe("hidden pages", () => {
  const hiddenPages = {
    officers: ["loops"],
    members: ["overview", "damage", "yourOverview"],
  } as const

  it("hides nothing from Leaders and Co-Leaders", () => {
    expect(hiddenPagesFor(hiddenPages, "Leader")).toEqual([])
    expect(visiblePagesFor(hiddenPages, "CoLeader")).toEqual([
      "damage",
      "leaderboard",
      "loops",
    ])
  })

  it("hides each role group's own list, never Your overview", () => {
    expect(visiblePagesFor(hiddenPages, "Officer")).toEqual([
      "damage",
      "leaderboard",
    ])
    expect(hiddenPagesFor(hiddenPages, "Member")).toEqual([
      "overview",
      "damage",
    ])
    expect(canHidePage("yourOverview")).toBe(false)
    expect(canHidePage("overview")).toBe(true)
  })
})
