import { useIsFetching, useQuery } from "@tanstack/react-query"
import type {
  GameCatalogDatasetKey,
  StorageModel,
} from "@workspace/game-catalog"
import { getDatasetRecords } from "@workspace/game-catalog/queries"
import type {
  PlayerDataChunkDto,
  PlayerDataChunkKey,
} from "@workspace/player-data"
import { getChunkData } from "@workspace/player-data/queries"

import {
  localReadQueryOptions,
  useQueryReadState,
  withReadTimeout,
} from "../lib"
import type { ReadState } from "../lib"

export type LocalDataSource = "catalog" | "player"

/** Query keys of the read layer; a sync invalidates `["local", source, key]` per item it wrote. */
export const localDataKeys = {
  all: ["local"] as const,
  composite: ["local", "composite"] as const,
  item: (source: LocalDataSource, key: string) =>
    ["local", source, key] as const,
}

/**
 * One catalog dataset, read from IndexedDB once per session and shared by every consumer. `select`
 * derives a view (a map by id, one event's battles); pass a module-level function or a memoised one
 * so the derived value stays referentially stable while the dataset is unchanged.
 */
export function useCatalogDataset<
  K extends GameCatalogDatasetKey,
  T = StorageModel<K>[],
>(key: K, select?: (records: StorageModel<K>[]) => T): ReadState<T> {
  const query = useQuery({
    queryKey: localDataKeys.item("catalog", key),
    queryFn: () => withReadTimeout(getDatasetRecords(key)),
    select,
    ...localReadQueryOptions,
  })
  return useQueryReadState(query)
}

/** One player-data chunk (null until it has synced once), read and shared like `useCatalogDataset`. */
export function usePlayerChunk<
  K extends PlayerDataChunkKey,
  T = PlayerDataChunkDto<K> | null,
>(key: K, select?: (chunk: PlayerDataChunkDto<K> | null) => T): ReadState<T> {
  const query = useQuery({
    queryKey: localDataKeys.item("player", key),
    queryFn: async () => (await withReadTimeout(getChunkData(key))) ?? null,
    select,
    ...localReadQueryOptions,
  })
  return useQueryReadState(query)
}

/** Whether any local read is being refreshed. A read keeps its old data meanwhile, so just after a
 *  sync one read can be new while another is not; a caller that needs them to match waits. */
export function useLocalDataRefreshing(): boolean {
  return useIsFetching({ queryKey: localDataKeys.all }) > 0
}

/** Records indexed by `id`; a module-level selector, so TanStack memoises the map per dataset. */
export function toById<T extends { id: string }>(records: T[]): Map<string, T> {
  return new Map(records.map((record) => [record.id, record]))
}

/** The dataset's only record (single-record datasets such as `npc-tiers`), or null when it has none;
 *  a module-level selector, like `toById`. */
export function firstRecord<T>(records: T[]): T | null {
  return records[0] ?? null
}

/** A split player chunk's records by unit id (`characters`, `mows`, `inventory-shards`); a chunk
 *  that has never synced gives an empty map. A module-level selector, like `toById`. */
export function toByUnitId<T extends { unitId: string }>(
  records: readonly T[] | null
): Map<string, T> {
  return new Map((records ?? []).map((record) => [record.unitId, record]))
}

/** A list chunk, empty until it has synced once; a module-level selector, like `toById`. */
export function orEmpty<T>(records: T[] | null): T[] {
  return records ?? []
}
