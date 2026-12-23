import { describe, expect, it } from "vitest"

import { offerEventPage } from "./offer-links"

describe("offerEventPage", () => {
  it("opens a Legendary Event for everyone", () => {
    const event = { kind: "legendaryEvent", number: 16 } as const
    expect(offerEventPage(event, "votanUthar", false)).toMatchObject({
      path: "/legendary-events/votanUthar",
    })
    expect(offerEventPage(event, undefined, false)).toMatchObject({
      path: "/legendary-events",
    })
  })

  it("opens a planner page only for a signed-in player", () => {
    const event = { kind: "hre", number: 47 } as const
    expect(offerEventPage(event, "hero", true)).toMatchObject({
      path: "/dailies/hre",
    })
    expect(offerEventPage(event, "hero", false)).toBeUndefined()
  })

  it("names the page of a season as the navigation does", () => {
    expect(
      offerEventPage(
        { kind: "season", season: "holidays", edition: "2026", day: null },
        undefined,
        true
      )
    ).toEqual({
      path: "/plan/survival",
      labelKey: "common:goals.tabs.survival",
    })
  })

  it("has no page for a battle pass", () => {
    expect(
      offerEventPage({ kind: "battlePass", number: 44 }, "hero", true)
    ).toBeUndefined()
  })
})
