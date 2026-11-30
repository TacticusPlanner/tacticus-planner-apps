import { useTranslation } from "react-i18next"
import { shardIcon } from "@workspace/game-catalog"

import { ItemIcon } from "@/shared/equipment"
import { EntityIcon } from "@/shared/ui"

import type { UnitTileEquipment, UnownedUnitTileData } from "../model/types"

// The pieces a unit's Cards tile and its Roster row draw the same way.

/** An equipped item as the game draws it (art and rarity frame, the relic frame on a relic), with
 *  the item level in the corner. */
export function EquipmentSlot({ item }: { item: UnitTileEquipment }) {
  return (
    <span className="mx-auto inline-flex" data-testid="unit-tile-item">
      <ItemIcon
        item={{
          id: item.equipmentId,
          rarity: item.rarity,
          isRelic: item.isRelic,
        }}
        level={item.level}
        size="icon-md"
      />
    </span>
  )
}

/**
 * An unowned unit's shard progress: have/need with a progressbar, the count alone without an unlock
 * cost, or the rarity it starts at when no shard data is known.
 */
export function UnownedDetails({ data }: { data: UnownedUnitTileData }) {
  const { t } = useTranslation(["common", "progression"])

  if (data.shards === undefined) {
    return data.rarity ? (
      <p
        className="pt-1 text-center text-xs text-muted-foreground"
        data-testid="unit-tile-starts"
      >
        {t("unitTile.startsAt", {
          rarity: t(`progression:rarities.${data.rarity}`),
        })}
      </p>
    ) : null
  }

  const { shards, unlockShards, mythicShards } = data
  const percent =
    unlockShards !== undefined && unlockShards > 0
      ? Math.min(100, Math.round((shards / unlockShards) * 100))
      : undefined

  return (
    <div className="flex flex-col items-stretch gap-1 pt-1">
      <span className="flex items-center justify-center gap-1.5 text-xs tabular-nums">
        <span data-testid="unit-tile-shards">
          <b className="font-bold">{shards}</b>
          {unlockShards === undefined ? null : `/${unlockShards}`}
        </span>
        {mythicShards !== undefined && mythicShards > 0 ? (
          <span
            className="inline-flex items-center gap-0.5"
            data-testid="unit-tile-mythic-shards"
          >
            <EntityIcon size="icon-sm" src={shardIcon("Mythic")} alt="" />
            {mythicShards}
          </span>
        ) : null}
      </span>
      {percent === undefined || unlockShards === undefined ? null : (
        <span
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={unlockShards}
          aria-valuenow={Math.min(shards, unlockShards)}
          aria-label={t("unitTile.unlockProgress")}
          className="h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <span
            className="block h-full rounded-full bg-progress"
            style={{ width: `${percent}%` }}
          />
        </span>
      )}
    </div>
  )
}
