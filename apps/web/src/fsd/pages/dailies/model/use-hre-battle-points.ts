import { useMemo } from "react"
import type { Rarity } from "@workspace/game-domain"

import { useSavedBattleProgress } from "@/features/daily-raids"
import type { EventBattlePoints } from "@/features/daily-raids"
import {
  capUnitState,
  questItemCapper,
  questTierCap,
} from "@/features/quest-event"
import type { HreCampaignScoring } from "@/entities/hre-mission"
import { combineReadStates } from "@/shared/lib"
import {
  orEmpty,
  toById,
  useCatalogDataset,
  usePlayerChunk,
} from "@/shared/local-data"
import {
  characterPowerAt,
  rosterCharacterPower,
  useUnitPowerContext,
} from "@/shared/unit-power"

import { hreBattlePoints } from "./hre-battle-points"
import type { PoweredUnit } from "./hre-battle-points"

export type HreBattlePointsState =
  | { status: "loading" }
  /** The event serves no campaign scoring, or the power data isn't there. */
  | { status: "unavailable" }
  | {
      status: "ready"
      points: EventBattlePoints
      /** The roster under a battle's rarity cap (null: none), as the skulls count it. */
      rosterAt: (cap: Rarity | null) => readonly PoweredUnit[]
    }

/** The event points a raid of every campaign battle pays the player, from the synced roster. */
export function useHreBattlePoints(
  scoring: HreCampaignScoring | null
): HreBattlePointsState {
  const roster = usePlayerChunk("characters", orEmpty)
  const characters = useCatalogDataset("characters", toById)
  const battles = useCatalogDataset("campaign-battles")
  const campaigns = useCatalogDataset("campaign-definitions")
  const equipment = useCatalogDataset("equipment")
  const unitPower = useUnitPowerContext()
  const progress = useSavedBattleProgress()
  const read = useMemo(
    () =>
      combineReadStates(
        roster,
        characters,
        battles,
        campaigns,
        equipment,
        unitPower
      ),
    [roster, characters, battles, campaigns, equipment, unitPower]
  )

  return useMemo((): HreBattlePointsState => {
    if (!scoring || read.status === "error") return { status: "unavailable" }
    if (read.status === "loading") return { status: "loading" }
    const [units, characterById, allBattles, definitions, items, context] =
      read.data
    if (!context) return { status: "unavailable" }
    const capItem = questItemCapper(items)
    const rosters = new Map<Rarity | null, PoweredUnit[]>()
    const rosterAt = (cap: Rarity | null) => {
      const known = rosters.get(cap)
      if (known) return known
      const tier = cap === null ? null : questTierCap(cap, items)
      const powered = units.flatMap((unit): PoweredUnit[] => {
        const character = characterById.get(unit.unitId)
        const power = tier
          ? characterPowerAt(
              unit.unitId,
              capUnitState(unit, tier, capItem).values,
              context
            )
          : rosterCharacterPower(unit, context)
        return character && power !== null
          ? [{ id: unit.unitId, faction: character.faction, power }]
          : []
      })
      rosters.set(cap, powered)
      return powered
    }
    return {
      status: "ready",
      rosterAt,
      points: hreBattlePoints({
        scoring,
        battles: allBattles,
        campaigns: definitions,
        rosterAt,
        borrowedPower: (characterId, cap) => {
          const tier = questTierCap(cap, items)
          return characterPowerAt(
            characterId,
            {
              progression: tier.progression,
              rank: tier.rank,
              appliedUpgradeSlots: [],
              activeAbilityLevel: tier.abilityLevel,
              passiveAbilityLevel: tier.abilityLevel,
            },
            context
          )
        },
        missedLightning: new Set(
          (progress ?? [])
            .filter((entry) => entry.lightningVictory === false)
            .map((entry) => entry.battleId)
        ),
      }),
    }
  }, [scoring, read, progress])
}
