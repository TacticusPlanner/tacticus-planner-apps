import { useMemo } from "react"
import { raidBossPortrait } from "@workspace/game-catalog"

import { toById, useCatalogDataset } from "@/shared/local-data"

import { resolvePrimeCharacterId, unitDisplayName } from "./unit-name"
import { useRaidBossLabels } from "./use-raid-boss-labels"

export type RaidBossDisplay = {
  /** The boss's or prime's localized name, from its unit-set id. */
  name: (unitSetId: string) => string
  /** Whether the name came from the localized names rather than the id. */
  hasName: (unitSetId: string) => boolean
  /** Its round portrait, or undefined for the initials badge. */
  portrait: (unitSetId: string) => string | undefined
}

/**
 * Names and portraits for raid encounters by unit-set id. Names come from the `raidBosses` i18n namespace;
 * portraits from the round-portrait override map plus, once the local roster catalog has loaded, the
 * playable-character icon of a prime. While the roster loads (or if it fails) portraits fall back to the
 * initials badge rather than holding the page.
 */
export function useRaidBossDisplay(): RaidBossDisplay {
  const { bossName, hasBossName } = useRaidBossLabels()
  const charactersRead = useCatalogDataset("characters", toById)
  const charactersById =
    charactersRead.status === "ready" ? charactersRead.data : undefined

  return useMemo<RaidBossDisplay>(
    () => ({
      name: (unitSetId) => bossName(unitSetId, unitDisplayName(unitSetId)),
      hasName: (unitSetId) => hasBossName(unitSetId),
      portrait: (unitSetId) =>
        raidBossPortrait(
          unitSetId,
          charactersById
            ? resolvePrimeCharacterId(unitSetId, charactersById)
            : undefined
        ),
    }),
    [bossName, hasBossName, charactersById]
  )
}
