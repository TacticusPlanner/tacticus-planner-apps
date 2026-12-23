import type { GuildRaidPrimeView } from "./guild-raid-status-view-model"

export type RaidPrimeState = "killed" | "notStarted" | "alive" | "unknown"

/** Where a prime stands, from its HP: dead at 0, not started at full HP, unknown when the game withheld it. */
export function primeState(hp: GuildRaidPrimeView["hp"]): RaidPrimeState {
  if (hp.kind === "unavailable") return "unknown"
  if (hp.remaining <= 0) return "killed"
  return hp.remaining >= hp.max ? "notStarted" : "alive"
}
