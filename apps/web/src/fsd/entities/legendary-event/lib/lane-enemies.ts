import { battleEnemies } from "./missions"
import type { LegendaryEventBattle, LegendaryEventLane } from "../model/types"

/**
 * The factions a lane's enemies belong to, most enemies first (ties by id), from the waves of the
 * lane's battles and the `npcs` dataset (V1's "vs Black Templars" track header). Built from the
 * waves rather than the lane's single catalog label, since some lanes mix factions (Fabius Bile's
 * Alpha is mostly Thousand Sons). Enemies the dataset cannot resolve are left out; a lane with no
 * served waves yields an empty list.
 */
export function laneEnemyFactions(
  lane: Pick<LegendaryEventLane, "battleIds">,
  battles: readonly Pick<LegendaryEventBattle, "id" | "waves">[],
  npcsById: ReadonlyMap<
    string,
    { factionId: string; traits: readonly string[] }
  >
): string[] {
  const laneBattleIds = new Set(lane.battleIds)
  const totals = new Map<string, number>()
  for (const battle of battles) {
    if (!laneBattleIds.has(battle.id)) continue
    const byFaction = battleEnemies(battle, npcsById).counts?.byFaction
    for (const [faction, count] of byFaction ?? []) {
      totals.set(faction, (totals.get(faction) ?? 0) + count)
    }
  }
  return [...totals]
    .toSorted(([a, countA], [b, countB]) =>
      countA === countB ? a.localeCompare(b) : countB - countA
    )
    .map(([faction]) => faction)
}
