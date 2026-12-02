import type { Rarity, UnitId, UpgradeId } from "@workspace/game-domain"

import type { DailyRaidResourceVisual } from "@/features/daily-raids"

const SHARD_PREFIXES = ["shard:", "mythic-shard:"] as const

/**
 * How a plan resource's details trigger draws it: the unit's portrait for `shard:<unit>` and
 * `mythic-shard:<unit>`, else the upgrade's rarity-framed icon. `undefined` for an upgrade the
 * catalog doesn't know (yet), which keeps its plain icon.
 */
export function goalResourceVisual(
  resourceId: string,
  upgradesById: ReadonlyMap<UpgradeId, { rarity: Rarity; crafted: boolean }>
): DailyRaidResourceVisual | undefined {
  const shardPrefix = SHARD_PREFIXES.find((prefix) =>
    resourceId.startsWith(prefix)
  )
  if (shardPrefix) {
    return {
      kind: "shard",
      unitId: resourceId.slice(shardPrefix.length) as UnitId,
    }
  }
  const upgrade = upgradesById.get(resourceId as UpgradeId)
  if (!upgrade) return undefined
  return {
    kind: "upgrade",
    id: resourceId as UpgradeId,
    rarity: upgrade.rarity,
    crafted: upgrade.crafted,
  }
}
