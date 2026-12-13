import type { TokenBucketData } from "./token-countdown"
import type { TokenLabelKey } from "./token-entries"

/** Where a token chip leads: the page that spends those tokens, where the app has one. */
const TOKEN_DESTINATIONS: Partial<Record<TokenLabelKey, string>> = {
  guildRaid: "/dailies/guild-raids",
  bombTokens: "/dailies/guild-raids",
  onslaught: "/my-game/onslaught",
}

export function tokenDestination(labelKey: TokenLabelKey): string | undefined {
  return TOKEN_DESTINATIONS[labelKey]
}

/** How many token types are full (Right now's "N capped"). */
export function countCapped(entries: { bucket: TokenBucketData }[]): number {
  return entries.filter((entry) => entry.bucket.current >= entry.bucket.max)
    .length
}
