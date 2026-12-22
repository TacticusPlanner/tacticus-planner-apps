import { describe, expect, it } from "vitest"

import { offerEventPage } from "./offer-links"

describe("offerEventPage", () => {
  it("opens a Legendary Event for everyone", () => {
    const event = { kind: "legendaryEvent", number: 16 } as const
    expect(offerEventPage(event, "votanUthar", false)).toBe(
      "/legendary-events/votanUthar"
    )
    expect(offerEventPage(event, undefined, false)).toBe("/legendary-events")
  })

  it("opens a planner page only for a signed-in player", () => {
    const event = { kind: "hre", number: 47 } as const
    expect(offerEventPage(event, "hero", true)).toBe("/dailies/hre")
    expect(offerEventPage(event, "hero", false)).toBeUndefined()
  })

  it("has no page for a battle pass", () => {
    expect(
      offerEventPage({ kind: "battlePass", number: 44 }, "hero", true)
    ).toBeUndefined()
  })
})
