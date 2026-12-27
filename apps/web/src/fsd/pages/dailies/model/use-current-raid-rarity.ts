import type { Rarity } from "@workspace/game-domain"

import { useGuildRaidStatus } from "@/entities/guild-raid-status"

/** The rarity of the boss the player's guild fights now; null without a guild, a running season or a
 *  readable status. */
export function useCurrentRaidRarity(): Rarity | null {
  const { data } = useGuildRaidStatus().query
  return data?.kind === "observed" && data.status.state === "active"
    ? (data.status.season?.difficulty ?? null)
    : null
}
