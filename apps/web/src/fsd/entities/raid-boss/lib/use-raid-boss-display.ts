import { useMemo } from "react"
import { raidBossPortrait } from "@workspace/game-catalog"

import { toById, useCatalogDataset } from "@/shared/local-data"

import { sharedPrimeSide } from "./encounter-unit"
import {
  resolvePrimeCharacterId,
  resolvePrimeName,
  unitDisplayName,
} from "./unit-name"
import { useRaidBossLabels } from "./use-raid-boss-labels"

export type RaidBossDisplay = {
  /**
   * The boss's or prime's name, from its unit-set id. A prime that is a playable character goes by that
   * character's in-game name (Blightbringer → Corrodius, Terminator → Baraqiel); anything else by its
   * localized unit name.
   */
  name: (unitSetId: string) => string
  /**
   * An encounter's name by its unit and slot (0 boss, 1 left prime, 2 right prime): its `name`, plus the side's
   * character where one unit stands for both primes ("Menhir – Hapthatra", "Menhir – Mesophet").
   */
  encounterName: (unitSetId: string, slot: number) => string
  /** Whether the name came from the localized names rather than the id. */
  hasName: (unitSetId: string) => boolean
  /** Its round portrait, or undefined for the initials badge. */
  portrait: (unitSetId: string) => string | undefined
}

/**
 * Names and portraits for raid encounters by unit-set id. Names come from the playable-character catalog for
 * primes that are characters, else the `raidBosses` i18n namespace; portraits from the round-portrait override
 * map plus, once the local roster catalog has loaded, the playable-character icon of a prime. While the roster
 * loads (or if it fails) names fall back to the unit names and portraits to the initials badge rather than
 * holding the page.
 */
export function useRaidBossDisplay(): RaidBossDisplay {
  const { bossName, hasBossName } = useRaidBossLabels()
  const charactersRead = useCatalogDataset("characters", toById)
  const charactersById =
    charactersRead.status === "ready" ? charactersRead.data : undefined

  return useMemo<RaidBossDisplay>(() => {
    const name = (unitSetId: string) =>
      (charactersById
        ? resolvePrimeName(unitSetId, charactersById)
        : undefined) ?? bossName(unitSetId, unitDisplayName(unitSetId))
    return {
      name,
      encounterName: (unitSetId, slot) => {
        const side = sharedPrimeSide(unitSetId, slot)
        return side ? `${name(unitSetId)} – ${name(side)}` : name(unitSetId)
      },
      hasName: (unitSetId) => hasBossName(unitSetId),
      portrait: (unitSetId) =>
        raidBossPortrait(
          unitSetId,
          charactersById
            ? resolvePrimeCharacterId(unitSetId, charactersById)
            : undefined
        ),
    }
  }, [bossName, hasBossName, charactersById])
}
