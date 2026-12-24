/** V1's six campaign-type options. See `raidsCampaignTypeOf` for how a V2 battle maps to one. */
export const RAIDS_CAMPAIGN_TYPES = [
  "Elite",
  "Extremis",
  "Standard",
  "Mirror",
  "Normal",
  "Early",
] as const
export type RaidsCampaignType = (typeof RAIDS_CAMPAIGN_TYPES)[number]

/** Indomitus, the campaign whose cheap opening nodes V1 calls Early / SuperEarly. */
const INDOMITUS_GROUP_ID = "campaign1"
const EARLY_ENERGY_COST = 5

/**
 * The one V1 campaign-type option a V2 battle belongs to, or `null` when it belongs to none
 * (Indomitus nodes below 5 energy, V1's "SuperEarly", which have no raid rewards). `releaseType` is
 * the battle's campaign group's (`standard` | `event`).
 */
export function raidsCampaignTypeOf(
  battle: { type: string; campaignGroupId: string; energyCost: number },
  releaseType: string | undefined
): RaidsCampaignType | null {
  switch (battle.type) {
    case "Elite":
    case "EliteMirror":
      return "Elite"
    case "Mirror":
      return "Mirror"
    case "Extremis":
      return "Extremis"
    case "Standard":
      if (releaseType === "event") return "Standard"
      if (battle.campaignGroupId === INDOMITUS_GROUP_ID) {
        if (battle.energyCost < EARLY_ENERGY_COST) return null
        if (battle.energyCost === EARLY_ENERGY_COST) return "Early"
      }
      return "Normal"
    default:
      return null
  }
}
