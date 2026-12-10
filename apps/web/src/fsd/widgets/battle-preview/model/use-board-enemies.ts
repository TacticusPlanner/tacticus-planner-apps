import { useCallback, useMemo } from "react"

import { useNpcPortraitSrc, useNpcsById } from "@/entities/npc"
import type {
  BattleBoardGrid,
  BoardCell,
  BoardUnit,
} from "@/shared/battle-board"

import { buildEnemyTile } from "./enemy-tile"
import type { EnemyNpcs, EnemyTileViewModel } from "./enemy-tile"
import { useEnemyLabels } from "./enemy-label"
import type { EnemyPlacement } from "./enemy-placement"

// A passive that makes a unit fly into a free hex on its first turn instead of starting on its
// spawn point (Stormboyz): the deploy screen does not show it.
const FLY_IN_PASSIVE = "StormboyzStrike"

/** The served NPCs as enemy tiles need them, and whether an NPC flies in instead of starting placed. */
export function useEnemyNpcs(): {
  npcs: EnemyNpcs
  fliesIn: (id: string) => boolean
} {
  const read = useNpcsById()
  const npcs: EnemyNpcs =
    read.status === "ready"
      ? read.data
      : read.status === "error"
        ? "unavailable"
        : "pending"
  const fliesIn = useCallback(
    (id: string) =>
      typeof npcs !== "string" &&
      (npcs.get(id)?.passiveAbilities.includes(FLY_IN_PASSIVE) ?? false),
    [npcs]
  )
  return { npcs, fliesIn }
}

/**
 * What the board draws for a battle: each placed enemy as a unit (portrait, "name, level" label)
 * with its tile for the details, and with `boss`, the boss's portrait on every platform it can
 * start on, over the platform's hexes.
 */
export function useBoardUnits(
  grid: BattleBoardGrid | undefined,
  placement: EnemyPlacement | undefined,
  npcs: EnemyNpcs,
  boss: { name: string; src: string | undefined } | undefined
): { units: BoardUnit[]; tiles: ReadonlyMap<string, EnemyTileViewModel> } {
  const portraitOf = useNpcPortraitSrc()
  const { enemyName, levelText } = useEnemyLabels()
  return useMemo(() => {
    const tiles = new Map<string, EnemyTileViewModel>()
    const enemies = (placement?.placed ?? []).map((placed) => {
      const tile = buildEnemyTile(
        { ...placed.enemy, count: 1 },
        placed.key,
        npcs
      )
      tiles.set(placed.key, tile)
      return {
        id: placed.key,
        column: placed.column,
        row: placed.row,
        ...(placed.footprint ? { footprint: placed.footprint } : {}),
        src: portraitOf(placed.enemy.id),
        label: [enemyName(tile), levelText(tile)]
          .filter((part): part is string => part !== undefined)
          .join(", "),
      }
    })
    const bosses = boss
      ? (grid?.bossPlatforms ?? []).flatMap((hexes, index) => {
          const first = hexes[0]
          return first
            ? [
                {
                  id: `boss-${index}`,
                  column: first.column,
                  row: first.row,
                  footprint: hexes,
                  src: boss.src,
                  label: boss.name,
                },
              ]
            : []
        })
      : []
    return { units: [...enemies, ...bosses], tiles }
  }, [grid, placement, npcs, boss, portraitOf, enemyName, levelText])
}

/** The enemy standing on `cell` (on any hex of its footprint), or undefined for an empty hex. */
export function enemyOnHex(
  units: readonly BoardUnit[],
  tiles: ReadonlyMap<string, EnemyTileViewModel>,
  cell: BoardCell
): EnemyTileViewModel | undefined {
  const unit = units.find((candidate) =>
    (candidate.footprint ?? [candidate]).some(
      (hex) => hex.column === cell.column && hex.row === cell.row
    )
  )
  return unit?.id ? tiles.get(unit.id) : undefined
}
