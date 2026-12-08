/** Which nodes the farming rankings cover: what the player has reached, or every node. */
export const FARMING_LOCATIONS = ["reached", "all"] as const
export type FarmingLocations = (typeof FARMING_LOCATIONS)[number]
