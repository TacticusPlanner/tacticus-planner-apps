import { campaignIcon, gameMenuIcon } from "@workspace/game-catalog"
import type { GameIcon } from "@workspace/game-catalog"
import { campaignIdSchema } from "@workspace/game-domain"

import type { RaidsCampaignType } from "../lib"

// Each campaign type by its game icon: storyline tiers by Indomitus' (where Normal and Early
// nodes live), an event's Standard tier by the campaign event mode, Extremis by the first event's.
const indomitus = campaignIdSchema.parse("campaign1")
export const campaignTypeIcons: Record<
  RaidsCampaignType,
  GameIcon | undefined
> = {
  Elite: campaignIcon(campaignIdSchema.parse("elite1"), "Elite"),
  Extremis: campaignIcon(campaignIdSchema.parse("eventCampaign1"), "Extremis"),
  Standard: gameMenuIcon("campaignEvent"),
  Mirror: campaignIcon(campaignIdSchema.parse("mirror1"), "Mirror"),
  Normal: campaignIcon(indomitus, "Standard"),
  Early: campaignIcon(indomitus, "Standard"),
}
