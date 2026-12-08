import type { PlanEventTrack } from "@/features/goal-planning"

/** Which track a tab ranks: the whole event (both tracks at once), or one track. */
export type EventTrackTab = PlanEventTrack["tier"]

/** The planner's tabs: the whole event first, as a player spends an event's energy, then Extremis
 *  (V1's first: it drops the rarer materials) and Standard. */
export const EVENT_TRACK_TIERS = [
  "event",
  "extremis",
  "standard",
] as const satisfies readonly EventTrackTab[]

export function isEventTrackTier(value: string): value is EventTrackTab {
  return (EVENT_TRACK_TIERS as readonly string[]).includes(value)
}

/** The ranked tracks of one tier, keeping the plan's ranking. */
export function tracksOfTier(
  tracks: readonly PlanEventTrack[],
  tier: EventTrackTab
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
