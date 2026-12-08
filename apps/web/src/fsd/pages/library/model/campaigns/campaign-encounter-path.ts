import { campaignDescriptor } from "@workspace/game-catalog"
import type { NpcEncounterStorageModel } from "@workspace/game-catalog"
import { campaignIdSchema } from "@workspace/game-domain"

import { campaignPath } from "./campaign-library"

type CampaignEncounter = Pick<
  NpcEncounterStorageModel,
  "source" | "groupId" | "battles"
>

/**
 * The Campaigns Library page an NPC's campaign or campaign event encounter links to: the campaign,
 * or for an event the tier the NPC fights in (Standard when it is in both). Undefined for any other
 * source, and for a campaign the Library can't name (it would only bounce back to the list).
 */
export function campaignEncounterPath(
  encounter: CampaignEncounter
): string | undefined {
  const groupId = campaignIdSchema.safeParse(encounter.groupId)
  if (!groupId.success) return undefined
  if (encounter.source === "campaign") {
    const type = encounter.battles[0]?.track ?? "Standard"
    return campaignDescriptor(groupId.data, type)
      ? campaignPath(encounter.groupId)
      : undefined
  }
  if (encounter.source !== "campaignEvent") return undefined
  const tracks = new Set(encounter.battles.map((battle) => battle.track))
  const type =
    tracks.has("Standard") || !tracks.has("Extremis") ? "Standard" : "Extremis"
  return campaignDescriptor(groupId.data, type)
    ? campaignPath(`${encounter.groupId}-${type.toLowerCase()}`)
    : undefined
}
