import Dexie, { type EntityTable } from "dexie"

import {
  catalogManifestMetadataKey,
  optionalDatasetKeys,
  servedDatasetKeys,
  type GameCatalogDatasetKey,
  type GameCatalogDatasetMetadata,
} from "./types"
import {
  datasetToStorageModels,
  mapDatasetRowToStorageModel,
} from "./game-catalog.mapper"
import type { StorageModel } from "./game-catalog.storage"

export const catalogDbName = "tacticus-planner-game-catalog"
// v8: add the `character-ability-costs` store (same additive cascade).
// v7: add the `guild-raid-meta` store (one complete guidance object). Purely additive — the store
// list below is derived from `servedDatasetKeys`, so Dexie's version cascade preserves all earlier
// catalog rows while creating the new store for clients currently on v6 or lower.
// v9: add the `horde-mode-tiers` store (same additive cascade).
// v10: drop the `lre-common` store (each `lres` record now carries its own `rewards` ladder) and its
// stale metadata row.
// v11: add the `mythic-quests` store (same additive cascade).
// v12: add the `unit-power` store (same additive cascade).
// v13: add the `quest-events` and `quest-crates` stores (same additive cascade).
// v14: add the `factions` and `damage-types` stores (same additive cascade).
// v15: add the `global-values` store (same additive cascade).
// v16: add the `progression-rules` store (same additive cascade).
// v17: add the `hre` store (same additive cascade).
// v18: add the `incursions` store (same additive cascade).
// v19: add the `npc-encounters` store (same additive cascade).
// v20: add the `npc-tiers` store (same additive cascade).
// v21: add the `event-shops` store (same additive cascade).
// v22: add the `offers` store (same additive cascade).
export const catalogDbVersion = 22

// One EntityTable per served dataset, keyed by "id" — computed from the same union that builds the
// stores below (GameCatalogDatasetKey === typeof servedDatasetKeys[number]), so every dataset store is
// properly typed without hand-declaring one property per dataset (11 of them).
type GameCatalogTables = {
  [K in GameCatalogDatasetKey]: EntityTable<StorageModel<K>, "id">
}

type GameCatalogDb = Dexie &
  GameCatalogTables & {
    metadata: EntityTable<GameCatalogDatasetMetadata, "key">
  }

/**
 * Single long-lived Dexie instance for the whole app's lifetime — idiomatic Dexie usage (repeatedly
 * closing/reopening a connection defeats its internal optimizations and is explicitly discouraged).
 * One complete `.version().stores()` block: this is greenfield (nothing has shipped), so there's no
 * historical version chain to replay. Dexie's own version-cascade upgrade mechanism — each version
 * declares its *complete* store list, and Dexie walks any older client through every version up to the
 * latest — is what future dataset additions should rely on (bump `catalogDbVersion`, add a new
 * `.version(N+1).stores({...})` block here), not a custom self-heal workaround: this replaces the
 * previous hand-rolled "detect a missing store and reopen one version higher" logic entirely.
 */
const catalogDb = new Dexie(catalogDbName) as GameCatalogDb

catalogDb
  .version(catalogDbVersion)
  .stores({
    metadata: "key",
    ...Object.fromEntries(servedDatasetKeys.map((key) => [key, "id"])),
    "lre-common": null,
  })
  // Every version bump adds a store, and an older client may already hold the manifest ETag that lists
  // its dataset (it skipped the key it didn't know yet). Drop the stored ETag so the next sync fetches the
  // manifest unconditionally: with an optional dataset the cache would otherwise read as complete on the
  // 304 and the new dataset would wait for the next manifest change.
  // v10 also drops the removed `lre-common` dataset's metadata row.
  .upgrade(async (transaction) => {
    const metadata = transaction.table<GameCatalogDatasetMetadata, string>(
      "metadata"
    )
    await metadata.update(catalogManifestMetadataKey, { etag: null })
    await metadata.delete("lre-common")
  })

export async function getGameCatalogMetadata() {
  const values = await catalogDb.metadata.toArray()

  return new Map(values.map((metadata) => [metadata.key, metadata]))
}

export function getManifestMetadata(
  metadata: ReadonlyMap<string, GameCatalogDatasetMetadata>
) {
  return metadata.get(catalogManifestMetadataKey)
}

export async function hasCompleteGameCatalogCache() {
  const metadata = await getGameCatalogMetadata()

  return servedDatasetKeys.every(
    (datasetKey) =>
      metadata.has(datasetKey) || optionalDatasetKeys.includes(datasetKey)
  )
}

/**
 * Replaces a changed dataset on re-sync: empties its store (`clear()` — full wipe, no merge) and re-adds
 * all records, plus its metadata, in one transaction. Stale rows are removed.
 */
export async function replaceGameCatalogDataset<
  K extends GameCatalogDatasetKey,
>(datasetKey: K, data: unknown, metadata: GameCatalogDatasetMetadata) {
  // datasetToStorageModels is a shape-agnostic, runtime-key-dispatched transform (it returns
  // Record<string, unknown>[] since it has no way to know its own dataset's specific shape at the
  // type level) — this single cast is the honest boundary where the payload, already validated by
  // datasetPayloadSchemas[datasetKey] (see game-catalog-api.ts), enters the typed store.
  const records = datasetToStorageModels[datasetKey](data).map(
    mapDatasetRowToStorageModel
  ) as StorageModel<K>[]

  // Bracket access on `catalogDb` (typed via the `GameCatalogTables` mapped type above) does not
  // collapse to a single `EntityTable<StorageModel<K>, "id">` for a still-generic `K` — TS distributes
  // it into a union across every dataset key instead, which then won't assign to `StorageModel<K>[]`.
  // Dexie's own `.table<T, TKey>()` overload takes its type arguments explicitly rather than inferring
  // through the intersection, so it collapses correctly here; it's the same accessor `getDatasetRecords`
  // below uses.
  const table = catalogDb.table<StorageModel<K>, string>(datasetKey)

  await catalogDb.transaction("rw", table, catalogDb.metadata, async () => {
    await table.clear()
    await table.bulkPut(records)
    await catalogDb.metadata.put(metadata)
  })
}

/** Empties a dataset the manifest no longer lists and drops its metadata, in one transaction. */
export async function removeGameCatalogDataset(
  datasetKey: GameCatalogDatasetKey
) {
  const table = catalogDb.table(datasetKey)

  await catalogDb.transaction("rw", table, catalogDb.metadata, async () => {
    await table.clear()
    await catalogDb.metadata.delete(datasetKey)
  })
}

export async function saveManifestMetadata(
  metadata: GameCatalogDatasetMetadata
) {
  await catalogDb.metadata.put(metadata)
}

export async function getDatasetRecords<K extends GameCatalogDatasetKey>(
  datasetKey: K
): Promise<StorageModel<K>[]> {
  return catalogDb.table<StorageModel<K>, string>(datasetKey).toArray()
}

/** One record of a dataset by its storage id, without reading the rest of the table. */
export async function getDatasetRecord<K extends GameCatalogDatasetKey>(
  datasetKey: K,
  id: string
): Promise<StorageModel<K> | undefined> {
  return catalogDb.table<StorageModel<K>, string>(datasetKey).get(id)
}

/** Whether a dataset has synced into this client at least once (its metadata row exists), which
 *  tells an empty-because-unsynced store apart from a synced one that lacks a record. */
export async function hasDatasetSynced(
  datasetKey: GameCatalogDatasetKey
): Promise<boolean> {
  return (await catalogDb.metadata.get(datasetKey)) !== undefined
}

/** Whether a full catalog sync has completed in this client at least once: the manifest metadata
 *  row is written only after every changed dataset stored. Before it, an optional dataset with no
 *  records is "not synced yet" rather than "not served". */
export async function hasCatalogSynced(): Promise<boolean> {
  return (
    (await catalogDb.metadata.get(catalogManifestMetadataKey)) !== undefined
  )
}

export async function clearGameCatalogDb() {
  await catalogDb.transaction(
    "rw",
    ["metadata", ...servedDatasetKeys],
    async () => {
      await catalogDb.metadata.clear()
      await Promise.all(
        servedDatasetKeys.map((key) => catalogDb.table(key).clear())
      )
    }
  )
}

export async function deleteGameCatalogDb(): Promise<void> {
  await catalogDb.delete()
}

/**
 * Closes this tab's connection for good (no automatic reopen), so a reset can delete the database
 * without this tab blocking it or recreating it before the page reloads. A pending open is
 * cancelled rather than awaited: on a broken database it may never finish.
 */
export function closeGameCatalogDb(): void {
  catalogDb.close({ disableAutoOpen: true })
}
