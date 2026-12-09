import type {
  NpcStorageModel,
  QuestEventStorageModel,
} from "@workspace/game-catalog"
import { rarityOrder } from "@workspace/game-domain"
import type { Rarity } from "@workspace/game-domain"

export type QuestBattle = QuestEventStorageModel["battles"][number]

/** A served enemy entry that is a board pickup (a power-up object), not an enemy. */
export function isBoardPickup(
  enemyId: string,
  npc: Pick<NpcStorageModel, "kind"> | undefined
): boolean {
  return npc ? npc.kind === "object" : enemyId.startsWith("powup")
}

/**
 * A battle's served enemy entries split into the enemies it fields and its board pickups, with the
 * enemies' unit count (pickups apart). `npcOf` resolves an entry's NPC record when loaded.
 */
export function splitEnemies<E extends { id: string; count: number }>(
  battle: { enemies: readonly E[] },
  npcOf: (id: string) => Pick<NpcStorageModel, "kind"> | undefined
): { enemies: E[]; pickups: E[]; enemyCount: number } {
  const enemies: E[] = []
  const pickups: E[] = []
  for (const enemy of battle.enemies)
    (isBoardPickup(enemy.id, npcOf(enemy.id)) ? pickups : enemies).push(enemy)
  return {
    enemies,
    pickups,
    enemyCount: enemies.reduce((sum, enemy) => sum + enemy.count, 0),
  }
}

/** A battle's drop odds per win, 0 when the catalog has no rate. */
export function dropOdds(battle: Pick<QuestBattle, "loot">): number {
  const { chanceNumerator, chanceDenominator } = battle.loot
  return chanceDenominator > 0 ? chanceNumerator / chanceDenominator : 0
}

/** The battles grouped under their tier, Common first, each in `number` order. */
export function battlesByTier(
  battles: readonly QuestBattle[]
): { tier: Rarity; battles: QuestBattle[] }[] {
  return rarityOrder
    .map((tier) => ({
      tier,
      battles: battles
        .filter((battle) => battle.tier === tier)
        .toSorted((a, b) => a.number - b.number),
    }))
    .filter((group) => group.battles.length > 0)
}

/** Each battle's served objective count, keyed by number, for fitting stored ticks. */
export function objectiveCounts(
  battles: readonly QuestBattle[]
): Map<number, number> {
  return new Map(
    battles.map((battle) => [battle.number, battle.objectives.length])
  )
}
