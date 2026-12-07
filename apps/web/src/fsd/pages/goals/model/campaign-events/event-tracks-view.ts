import type { CampaignEventTier } from "@/entities/campaign-insight"
import type { PlanEventTrack } from "@/features/goal-planning"

/** The planner's track tabs, Extremis first as V1 opened it: it drops the rarer materials. */
export const EVENT_TRACK_TIERS = [
  "extremis",
  "standard",
] as const satisfies readonly CampaignEventTier[]

export function isEventTrackTier(value: string): value is CampaignEventTier {
  return (EVENT_TRACK_TIERS as readonly string[]).includes(value)
}

/** The ranked tracks of one tier, keeping the plan's ranking. */
export function tracksOfTier(
  tracks: readonly PlanEventTrack[],
  tier: CampaignEventTier
): PlanEventTrack[] {
  return tracks.filter((track) => track.tier === tier)
}

/** A node as the game numbers it on the event map: "4", or "2B" for a Challenge node. */
export function eventNodeNumber(node: {
  nodeNumber: number
  challenge: boolean
}): string {
  return `${node.nodeNumber}${node.challenge ? "B" : ""}`
}
