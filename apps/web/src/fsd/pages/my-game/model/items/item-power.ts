import {
  expectedChainedProcs,
  itemCombatStats,
  mostWeaponHits,
} from "@workspace/game-domain"
import type { PowerItem } from "@workspace/game-domain"

import { characterPowerAt } from "@/shared/unit-power"
import type {
  RosterPowerCharacter,
  UnitPowerContext,
} from "@/shared/unit-power"

import type { ItemCopy, Loadout, LoadoutScorer } from "./loadout"

function worn(loadout: Loadout): ItemCopy[] {
  return loadout.filter((copy): copy is ItemCopy => copy !== undefined)
}

/** Scores loadouts with the game's power formula for each synced character in `roster`. */
export function loadoutScorer(
  context: UnitPowerContext,
  roster: readonly RosterPowerCharacter[]
): LoadoutScorer {
  const records = new Map(roster.map((record) => [record.unitId, record]))
  return {
    power(characterId, loadout) {
      const record = records.get(characterId)
      if (!record) return null
      return characterPowerAt(
        characterId,
        {
          rank: record.rank,
          progression: record.progressionIndex,
          appliedUpgradeSlots: record.appliedUpgradeSlots ?? [],
          activeAbilityLevel: record.abilities?.[0]?.level ?? 1,
          passiveAbilityLevel: record.abilities?.[1]?.level ?? 1,
          items: worn(loadout).map(({ itemId, level }) => ({
            equipmentId: itemId,
            level,
          })),
        },
        context
      )
    },
    crits(characterId, loadout) {
      const character = context.characters.get(characterId)
      if (!character) return null
      const items: { item: PowerItem; level: number }[] = []
      for (const { itemId, level } of worn(loadout)) {
        const item = context.items.get(itemId)
        if (!item?.levels[level - 1]) return null
        items.push({ item, level })
      }
      const hits = mostWeaponHits(character)
      return {
        hits,
        expected: expectedChainedProcs(itemCombatStats(items).critChance, hits),
      }
    },
  }
}
