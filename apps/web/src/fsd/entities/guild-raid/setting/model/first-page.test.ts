import { describe, expect, it } from "vitest"

import { firstPageFor, isBuiltPage } from "./first-page"

describe("firstPageFor", () => {
  const firstPage = { leaders: "leaderboard", members: "loops" } as const

  it("gives Leaders, Co-Leaders and Officers the Leaders setting", () => {
    expect(firstPageFor(firstPage, "Leader")).toBe("leaderboard")
    expect(firstPageFor(firstPage, "CoLeader")).toBe("leaderboard")
    expect(firstPageFor(firstPage, "Officer")).toBe("leaderboard")
  })

  it("gives Members the Members setting", () => {
    expect(firstPageFor(firstPage, "Member")).toBe("loops")
  })

  it("opens Damage for a page the app has not built yet", () => {
    const defaults = { leaders: "overview", members: "yourOverview" } as const

    expect(firstPageFor(defaults, "Leader")).toBe("damage")
    expect(firstPageFor(defaults, "Member")).toBe("damage")
    expect(isBuiltPage("tokens")).toBe(false)
    expect(isBuiltPage("loops")).toBe(true)
  })
})
