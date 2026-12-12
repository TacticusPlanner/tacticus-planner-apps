import { useMemo } from "react"
import type { CharacterStorageModel } from "@workspace/game-catalog"
import type { UpgradeId } from "@workspace/game-domain"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import {
  mapCharacterStorageToDomain,
  upgradeUsers,
  useUpgradesById,
} from "@/entities/rank-lookup"
import type { OwnedRankProgress, UpgradeUser } from "@/entities/rank-lookup"
import { combineReadStates, readyData } from "@/shared/lib"
import type { ReadState } from "@/shared/lib"
import { useCatalogDataset, usePlayerChunk } from "@/shared/local-data"

const toCharacters = (records: CharacterStorageModel[]) =>
  records.map(mapCharacterStorageToDomain)

const toOwned = (
  chunk: PlayerDataChunkDto<"characters"> | null
): ReadonlyMap<string, OwnedRankProgress> | null =>
  chunk
    ? new Map(
        chunk.map((record) => [
          record.unitId,
          {
            rank: record.rank,
            appliedUpgradeSlots: record.appliedUpgradeSlots,
          },
        ])
      )
    : null

export interface UpgradeUsersData {
  users: UpgradeUser[]
  /** The synced roster's rank progress by character id; null without a synced roster. */
  owned: ReadonlyMap<string, OwnedRankProgress> | null
}

/** The characters whose rank-ups use `materialId` (see `upgradeUsers`) and the player's roster. */
export function useUpgradeUsers(
  materialId: UpgradeId
): ReadState<UpgradeUsersData> {
  const characters = useCatalogDataset("characters", toCharacters)
  const upgrades = useUpgradesById()
  const roster = usePlayerChunk("characters", toOwned)
  const catalogCharacters = readyData(characters)
  const upgradesById = readyData(upgrades)
  const users = useMemo(
    () =>
      catalogCharacters && upgradesById
        ? upgradeUsers(materialId, catalogCharacters, upgradesById)
        : [],
    [materialId, catalogCharacters, upgradesById]
  )
  const read = combineReadStates(characters, upgrades, roster)
  if (read.status !== "ready") return read
  return {
    status: "ready",
    retry: read.retry,
    data: { users, owned: read.data[2] },
  }
}
