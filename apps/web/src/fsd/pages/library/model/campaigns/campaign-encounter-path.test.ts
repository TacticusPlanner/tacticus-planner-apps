import { describe, expect, it } from "vitest"
import type { NpcEncounterStorageModel } from "@workspace/game-catalog"

import { campaignEncounterPath } from "./campaign-encounter-path"

const encounter = (
  source: string,
  groupId: string,
  tracks: (string | null)[]
) =>
  ({
    source,
    groupId,
    battles: tracks.map((track) => ({ track })),
  }) as unknown as NpcEncounterStorageModel

describe("campaignEncounterPath", () => {
  it("links a campaign to its page", () => {
    expect(
      campaignEncounterPath(encounter("campaign", "elite2", ["Elite"]))
    ).toBe("/library/campaigns/elite2")
  })

  it("links an event to its Standard tier when the NPC is in Standard only", () => {
    expect(
      campaignEncounterPath(
        encounter("campaignEvent", "eventCampaign3", ["Standard"])
      )
    ).toBe("/library/campaigns/eventCampaign3-standard")
  })

  it("links an event to its Extremis tier when the NPC is in Extremis only", () => {
    expect(
      campaignEncounterPath(
        encounter("campaignEvent", "eventCampaign3", ["Extremis"])
      )
    ).toBe("/library/campaigns/eventCampaign3-extremis")
  })

  it("prefers the Standard tier when the NPC is in both", () => {
    expect(
      campaignEncounterPath(
        encounter("campaignEvent", "eventCampaign3", ["Extremis", "Standard"])
      )
    ).toBe("/library/campaigns/eventCampaign3-standard")
  })

  it("doesn't link a campaign the Library can't name", () => {
    expect(
      campaignEncounterPath(
        encounter("campaignEvent", "eventCampaign8", ["Standard"])
      )
    ).toBeUndefined()
    expect(
      campaignEncounterPath(encounter("campaign", "campaign9", ["Standard"]))
    ).toBeUndefined()
  })
})
