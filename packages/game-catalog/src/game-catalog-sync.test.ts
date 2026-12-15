import Dexie from "dexie"
import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  GameCatalogHttpClient,
  type GameCatalogClient,
  type GameCatalogManifestResult,
} from "./game-catalog-api"
import {
  catalogDbName,
  catalogDbVersion,
  getDatasetRecords,
  hasCompleteGameCatalogCache,
} from "./game-catalog-storage"
import { syncGameCatalog } from "./game-catalog-sync"
import {
  catalogManifestMetadataKey,
  servedDatasetKeys,
  type GameCatalogDatasetEnvelope,
  type GameCatalogManifest,
  type GameCatalogManifestDataset,
} from "./types"
import globalValuesPayload from "./schemas/global-values.fixture.json"
import progressionRulesPayload from "./schemas/progression-rules.fixture.json"
import hrePayload from "./schemas/hre.fixture.json"
import incursionsPayload from "./schemas/incursions.fixture.json"
import guildWarPayload from "./schemas/guild-war.fixture.json"
import survivalEventsPayload from "./schemas/survival-events.fixture.json"
import offersPayload from "./schemas/offers.fixture.json"
import npcEncountersPayload from "./schemas/npc-encounters.fixture.json"

// The fake client bypasses zod (the real GameCatalogHttpClient validates); these records only need the shape
// the storage adapters key on (an id, a groupId, etc.), not the full served schema.
const datasetData: Record<string, unknown> = {
  characters: [
    {
      id: "c1",
      name: "Apothecary",
      faction: "Ultramarines",
      alliance: "Imperial",
      initialRarity: "Common",
    },
  ],
  npcs: [{ id: "n1", name: "Drone" }],
  mows: [{ id: "m1", name: "Stomper", faction: "Orks", unitKind: "mow" }],
  "mow-upgrade-costs": [
    { level: 2, gold: 10, salvage: 5 },
    { level: 3, gold: 20, salvage: 8 },
  ],
  "character-ability-costs": [
    { level: 2, gold: 25, badges: { rarity: "Common", amount: 1 } },
    { level: 3, gold: 50, badges: { rarity: "Common", amount: 1 } },
  ],
  upgrades: [
    { id: "u1", material: "Seal", rarity: "Common", craftable: false },
  ],
  equipment: [
    {
      id: "e1",
      name: "Field",
      rarity: "Common",
      type: "I_Crit",
      upgradeLevels: [{ goldCost: 0, salvageCost: 10, mythicSalvageCost: 0 }],
    },
  ],
  "campaign-battles": [
    { id: "I01", campaignGroupId: "g1", type: "Standard", challenge: false },
  ],
  "campaign-definitions": [
    {
      groupId: "g1",
      faction: "Ultramarines",
      releaseType: "standard",
      battleIds: ["I01"],
    },
  ],
  lres: [
    {
      id: "emperLucius",
      name: "Lucius",
      rewards: {
        shardsPerChest: 25,
        chestsMilestones: [{ chestLevel: 1, engramCost: 60 }],
      },
    },
    {
      id: "votanUthar",
      name: "Uthar",
      rewards: {
        shardsPerChest: 25,
        chestsMilestones: [
          { chestLevel: 1, engramCost: 60 },
          { chestLevel: 2, engramCost: 80 },
        ],
      },
    },
  ],
  "lre-battles": [
    { id: "emperLucius-alpha-1", lreId: "emperLucius", track: "alpha" },
  ],
  "horde-mode-tiers": [
    {
      id: "horde-mode-tiers",
      tiers: [
        { tier: "S", multiplier: 1.85 },
        { tier: "A", multiplier: 1.55 },
        { tier: "B", multiplier: 1.25 },
        { tier: "C", multiplier: 1.05 },
      ],
      characters: [{ unitId: "ultraCalgar", tier: "A", multiplier: 1.65 }],
    },
  ],
  "npc-tiers": [
    {
      id: "npc-tiers",
      tiers: [
        { tier: "S", multiplier: 1.9 },
        { tier: "D", multiplier: 1 },
      ],
      npcs: [{ npcId: "darkaNpc2Hellblaster", tier: "D" }],
    },
  ],
  shops: [
    { id: "guild", slots: [] },
    { id: "war", slots: [] },
    { id: "rogue-trader", slots: [] },
    { id: "crusade", slots: [] },
  ],
  "guild-raid-meta": {
    sourceId: "terminus-maximus-guild-raid-boss-meta",
    updatedOn: "2026-07-01",
    comps: [
      {
        id: "admech",
        signatureUnitId: "admecActus",
        coreCharacterIds: ["admecActus"],
        flexCharacterIds: [],
        mowIds: ["mowBiovore"],
      },
    ],
    bosses: [],
    primes: [],
  },
  "mythic-quests": [
    {
      unitId: "blackAbaddon",
      quests: [
        {
          number: 1,
          tasks: [],
          rewards: [{ type: "Gold", amount: 250000 }],
        },
      ],
    },
  ],
  "unit-power": [
    {
      id: "unit-power",
      heroProgressionSteps: [],
      mowProgressionSteps: [],
      damageProfileModifiers: [],
      traitPowerModifiers: [],
      abilityPowerModifiers: [],
      abilityPowerCurves: { active: [], passive: [], relic: [] },
      units: [],
    },
  ],
  "quest-events": [
    {
      featuredCharacterId: "astarCyrus",
      allowedFactionIds: ["AdeptusAstartes"],
      enemyFactionIds: ["Necrons"],
      battles: [],
      tokens: {
        max: 6,
        regenSeconds: 7200,
        regenAmount: 1,
        refillGemsCost: 50,
      },
      scorePoints: { pointsPerStar: 100, maxPointsForLightningVictory: 100 },
    },
  ],
  "quest-crates": [{ number: 1, points: 1000, rewards: [] }],
  factions: [
    {
      id: "Ultramarines",
      alliance: "Imperial",
      unlockDateUtc: "2022-01-01T00:00:00Z",
      collectionFaction: false,
    },
  ],
  "damage-types": [{ id: "Flame", piercingRatio: 25, traits: ["OnFire"] }],
  "global-values": globalValuesPayload,
  "progression-rules": progressionRulesPayload,
  hre: hrePayload,
  incursions: incursionsPayload,
  "npc-encounters": npcEncountersPayload,
  "guild-war": guildWarPayload,
  "survival-events": survivalEventsPayload,
  offers: offersPayload,
  "event-shops": [
    {
      id: "june-2026",
      eventKey: "June2026",
      definitionId: "armageddon-shop",
      currency: "seasonalEventCurrencyJune2026",
      startUtc: "2026-06-22T00:00:00+00:00",
      dayCount: 7,
      milestones: [],
      weeks: [
        {
          week: 1,
          slots: [],
          progressChests: [],
          missions: { daily: [], free: [], premium: [] },
        },
      ],
    },
    {
      id: "october-2026",
      eventKey: "October2026",
      definitionId: "armageddon-shop",
      currency: "seasonalEventCurrencyOctober2026",
      startUtc: "2026-10-26T00:00:00+00:00",
      dayCount: 7,
      milestones: [],
      weeks: [
        {
          week: 1,
          slots: [],
          progressChests: [],
          missions: { daily: [], free: [], premium: [] },
        },
      ],
    },
  ],
}

function createManifest(
  hashes: Record<string, string> = {}
): GameCatalogManifest {
  return {
    version: "dev-1",
    schemaHash: "schema-11",
    gameVersion: "1.40",
    sourceHash: `source-${Object.values(hashes).join("-") || "base"}`,
    datasets: servedDatasetKeys.map((key) => ({
      key,
      hash: hashes[key] ?? `${key}-h1`,
      url: `/api/v1/game-catalog/${key}`,
    })),
  }
}

class FakeGameCatalogClient implements GameCatalogClient {
  readonly downloaded: string[] = []
  readonly manifestRequests: (string | undefined)[] = []

  constructor(
    private readonly manifest: GameCatalogManifest,
    private readonly notModified = false,
    private readonly dataOverride: Record<string, unknown> = {},
    private readonly failKeys: ReadonlySet<string> = new Set()
  ) {}

  getManifest(etag?: string): Promise<GameCatalogManifestResult> {
    this.manifestRequests.push(etag)

    if (this.notModified && etag) {
      return Promise.resolve({ status: "not-modified" })
    }

    return Promise.resolve({
      status: "ok",
      etag: `"${this.manifest.sourceHash}"`,
      manifest: this.manifest,
    })
  }

  getDataset(
    dataset: GameCatalogManifestDataset
  ): Promise<GameCatalogDatasetEnvelope> {
    if (this.failKeys.has(dataset.key)) {
      return Promise.reject(new Error(`boom for ${dataset.key}`))
    }

    this.downloaded.push(dataset.key)

    return Promise.resolve({
      version: this.manifest.version,
      schemaHash: this.manifest.schemaHash,
      gameVersion: this.manifest.gameVersion,
      sourceHash: this.manifest.sourceHash,
      datasetKey: dataset.key,
      datasetHash: dataset.hash,
      data: this.dataOverride[dataset.key] ?? datasetData[dataset.key],
    })
  }
}

function resetDb() {
  return Dexie.delete(catalogDbName)
}

function deleteDatasetMetadata(datasetKey: string) {
  return new Promise<void>((resolve, reject) => {
    const request = indexedDB.open(catalogDbName)

    request.onsuccess = () => {
      const db = request.result
      const transaction = db.transaction("metadata", "readwrite")
      transaction.objectStore("metadata").delete(datasetKey)
      transaction.oncomplete = () => {
        db.close()
        resolve()
      }
      transaction.onerror = () => reject(transaction.error as Error)
    }
    request.onerror = () => reject(request.error as Error)
  })
}

// Simulates a real pre-existing client one version behind — missing a dataset (`missingKey`) that was
// added in a later version. Opens the *raw* IDB API directly (not Dexie) at `catalogDbVersion - 1` to
// set up that "before" state; the migrated storage code then opens at the current `catalogDbVersion`
// via the app's normal path, and Dexie's own version-upgrade cascade (not a custom self-heal
// workaround) must create the missing store so the sync proceeds normally.
// `syncedCharacter`, when given, is an already-synced row: its metadata matches the manifest, so a sync leaves it.
function seedDbMissingStore(
  missingKey: string,
  syncedCharacter?: { id: string }
) {
  return new Promise<void>((resolve, reject) => {
    const request = indexedDB.open(catalogDbName, catalogDbVersion - 1)

    request.onupgradeneeded = () => {
      const db = request.result
      const metadata = db.createObjectStore("metadata", { keyPath: "key" })

      for (const key of servedDatasetKeys) {
        if (key !== missingKey) {
          const store = db.createObjectStore(key, { keyPath: "id" })
          if (key === "characters" && syncedCharacter) {
            store.put(syncedCharacter)
            metadata.put({
              key,
              hash: `${key}-h1`,
              catalogVersion: "dev-1",
              gameVersion: "1.40",
              schemaHash: "schema-11",
              updatedAt: "2026-10-01T00:00:00Z",
            })
          }
        }
      }
    }

    request.onsuccess = () => {
      request.result.close()
      resolve()
    }
    request.onerror = () => reject(request.error as Error)
  })
}

// Simulates a client synced by the previous build: every store but `skippedKey` exists, every other dataset
// has its metadata, and the manifest row holds an ETag for a manifest that already listed `skippedKey`
// (which that build did not know, so never downloaded).
function seedSyncedDbBeforeStores(
  skippedKeys: readonly string[],
  etag: string
) {
  return new Promise<void>((resolve, reject) => {
    const request = indexedDB.open(catalogDbName, catalogDbVersion - 1)

    request.onupgradeneeded = () => {
      const db = request.result
      const metadata = db.createObjectStore("metadata", { keyPath: "key" })
      const row = {
        catalogVersion: "dev-1",
        gameVersion: "1.40",
        schemaHash: "schema-11",
        updatedAt: "2026-10-01T00:00:00Z",
      }

      for (const key of servedDatasetKeys) {
        if (!skippedKeys.includes(key)) {
          db.createObjectStore(key, { keyPath: "id" })
          metadata.put({ ...row, key, hash: `${key}-h1` })
        }
      }
      metadata.put({
        ...row,
        key: catalogManifestMetadataKey,
        hash: "source-base",
        etag,
      })
    }

    request.onsuccess = () => {
      request.result.close()
      resolve()
    }
    request.onerror = () => reject(request.error as Error)
  })
}

beforeEach(resetDb)

describe("syncGameCatalog", () => {
  it("downloads every dataset on first sync and stores denormalized records", async () => {
    const client = new FakeGameCatalogClient(createManifest())

    const result = await syncGameCatalog(client)

    expect(result.status).toBe("ready")
    expect(result.firstTime).toBe(true)
    expect(result.gameVersion).toBe("1.40")
    expect(result.downloaded.sort()).toEqual([...servedDatasetKeys].sort())
    expect(await hasCompleteGameCatalogCache()).toBe(true)

    const characters = await getDatasetRecords("characters")
    expect(characters).toHaveLength(1)
    expect(characters[0]?.id).toBe("c1")

    // campaign-battles key on battle id (carrying campaignGroupId); campaign-definitions key on groupId.
    const battles = await getDatasetRecords("campaign-battles")
    expect(battles[0]?.id).toBe("I01")
    expect(battles[0]?.campaignGroupId).toBe("g1")
    expect((await getDatasetRecords("campaign-definitions"))[0]?.id).toBe("g1")

    // The mow upgrade-cost ladder is its own dataset, keyed by the ability level it raises a MoW to.
    const ladder = await getDatasetRecords("mow-upgrade-costs")
    expect(ladder.map((row) => row.id)).toEqual(["2", "3"])

    const abilityLadder = await getDatasetRecords("character-ability-costs")
    expect(abilityLadder.map((row) => row.id)).toEqual(["2", "3"])

    // lres key on the snowprint string id, each carrying its own reward ladder (no lre-common).
    const lres = await getDatasetRecords("lres")
    expect(lres.map((lre) => lre.id).sort()).toEqual([
      "emperLucius",
      "votanUthar",
    ])
    expect(
      lres.map((lre) => lre.rewards.chestsMilestones.length).sort()
    ).toEqual([1, 2])
    expect(result.downloaded).not.toContain("lre-common")

    // mythic-quests key on the character id (one record per character with quests).
    expect((await getDatasetRecords("mythic-quests"))[0]?.id).toBe(
      "blackAbaddon"
    )
  })

  it("reports the target game version and first-time flag with download progress", async () => {
    const onProgress = vi.fn()

    await syncGameCatalog(new FakeGameCatalogClient(createManifest()), {
      onProgress,
    })

    expect(onProgress).toHaveBeenCalled()
    for (const [progress] of onProgress.mock.calls) {
      expect(progress).toMatchObject({ gameVersion: "1.40", firstTime: true })
    }

    const updated = { ...createManifest(), gameVersion: "1.41" }
    updated.datasets = updated.datasets.map((dataset) =>
      dataset.key === "characters" ? { ...dataset, hash: "changed" } : dataset
    )
    onProgress.mockClear()

    await syncGameCatalog(new FakeGameCatalogClient(updated), { onProgress })

    expect(onProgress).toHaveBeenLastCalledWith(
      expect.objectContaining({ gameVersion: "1.41", firstTime: false })
    )
  })

  it("reports no progress when a fresh manifest has nothing new to download", async () => {
    await syncGameCatalog(new FakeGameCatalogClient(createManifest()))
    const onProgress = vi.fn()

    // A 200 for an unchanged manifest, as when the ETag could not be read back cross-origin.
    const result = await syncGameCatalog(
      new FakeGameCatalogClient(createManifest()),
      { onProgress }
    )

    expect(result.status).toBe("ready")
    expect(result.downloaded).toEqual([])
    expect(onProgress).not.toHaveBeenCalled()
  })

  it("treats a 304 with a complete cache as ready and a later sync as not first-time", async () => {
    await syncGameCatalog(new FakeGameCatalogClient(createManifest()))

    const result = await syncGameCatalog(
      new FakeGameCatalogClient(createManifest(), true)
    )

    expect(result.status).toBe("ready")
    expect(result.firstTime).toBe(false)
    expect(result.gameVersion).toBe("1.40")
  })

  it("refetches the manifest without an ETag and repairs an incomplete cache after a 304", async () => {
    const manifest = createManifest()
    await syncGameCatalog(new FakeGameCatalogClient(manifest))
    await deleteDatasetMetadata("lre-battles")

    const client = new FakeGameCatalogClient(manifest, true)
    const result = await syncGameCatalog(client)

    expect(client.manifestRequests).toEqual([
      `"${manifest.sourceHash}"`,
      undefined,
    ])
    expect(client.downloaded).toEqual(["lre-battles"])
    expect(result.status).toBe("ready")
    expect(result.downloaded).toEqual(["lre-battles"])
    expect(await hasCompleteGameCatalogCache()).toBe(true)
  })

  it("syncs horde-mode-tiers as its single record", async () => {
    await syncGameCatalog(new FakeGameCatalogClient(createManifest()))

    expect(await getDatasetRecords("horde-mode-tiers")).toEqual([
      expect.objectContaining({ id: "horde-mode-tiers" }),
    ])
  })

  it("syncs npc-tiers as its single record, and is ready without it", async () => {
    await syncGameCatalog(new FakeGameCatalogClient(createManifest()))
    expect(await getDatasetRecords("npc-tiers")).toEqual([
      expect.objectContaining({ id: "npc-tiers" }),
    ])

    await resetDb()
    const manifest = createManifest()
    const result = await syncGameCatalog(
      new FakeGameCatalogClient({
        ...manifest,
        datasets: manifest.datasets.filter(
          (dataset) => dataset.key !== "npc-tiers"
        ),
      })
    )
    expect(result.status).toBe("ready")
    expect(await getDatasetRecords("npc-tiers")).toEqual([])
  })

  it("syncs unit-power as its single record, and is ready without it", async () => {
    await syncGameCatalog(new FakeGameCatalogClient(createManifest()))
    expect(await getDatasetRecords("unit-power")).toEqual([
      expect.objectContaining({ id: "unit-power" }),
    ])

    await resetDb()
    const manifest = createManifest()
    const result = await syncGameCatalog(
      new FakeGameCatalogClient({
        ...manifest,
        datasets: manifest.datasets.filter(
          (dataset) => dataset.key !== "unit-power"
        ),
      })
    )
    expect(result.status).toBe("ready")
    expect(await getDatasetRecords("unit-power")).toEqual([])
  })

  it("keys quest-events by featured hero and quest-crates by number, and is ready without them", async () => {
    await syncGameCatalog(new FakeGameCatalogClient(createManifest()))
    expect(await getDatasetRecords("quest-events")).toEqual([
      expect.objectContaining({ id: "astarCyrus" }),
    ])
    expect(await getDatasetRecords("quest-crates")).toEqual([
      expect.objectContaining({ id: "1", points: 1000 }),
    ])

    await resetDb()
    const manifest = createManifest()
    const result = await syncGameCatalog(
      new FakeGameCatalogClient({
        ...manifest,
        datasets: manifest.datasets.filter(
          (dataset) =>
            dataset.key !== "quest-events" && dataset.key !== "quest-crates"
        ),
      })
    )
    expect(result.status).toBe("ready")
  })

  it("stores the one global-values record under the dataset key", async () => {
    await syncGameCatalog(new FakeGameCatalogClient(createManifest()))
    expect(await getDatasetRecords("global-values")).toEqual([
      expect.objectContaining({ id: "global-values", maxStamina: 60 }),
    ])
  })

  it("stores the one progression-rules record under the dataset key", async () => {
    await syncGameCatalog(new FakeGameCatalogClient(createManifest()))
    const [rules] = await getDatasetRecords("progression-rules")
    expect(rules).toMatchObject({ id: "progression-rules" })
    expect(rules?.xpLevels).toHaveLength(64)
  })

  it("keys the hre records by their game event id", async () => {
    await syncGameCatalog(new FakeGameCatalogClient(createManifest()))
    const records = await getDatasetRecords("hre")
    expect(records.map((record) => record.id)).toEqual([
      "hero_release_event_1",
      "hero_release_event_2",
    ])
  })

  it("stores one npc-encounters row per npc, source and group, and is ready without the dataset", async () => {
    await syncGameCatalog(new FakeGameCatalogClient(createManifest()))
    const ids = (await getDatasetRecords("npc-encounters")).map(
      (record) => record.id
    )
    expect(ids).toHaveLength(npcEncountersPayload.length)
    expect(ids).toContain("tyranNpc3Termagant|campaign|campaign3")
    expect(ids).toContain("tyranNpc3Termagant|onslaught|onslaught")

    await resetDb()
    const manifest = createManifest()
    const result = await syncGameCatalog(
      new FakeGameCatalogClient({
        ...manifest,
        datasets: manifest.datasets.filter(
          (dataset) => dataset.key !== "npc-encounters"
        ),
      })
    )
    expect(result.status).toBe("ready")
    expect(await getDatasetRecords("npc-encounters")).toEqual([])
  })

  it("creates the v19 npc-encounters store for a client one version behind and keeps its other rows", async () => {
    const syncedCharacter = { id: "already-synced" }
    await seedDbMissingStore("npc-encounters", syncedCharacter)
    const client = new FakeGameCatalogClient(createManifest())

    const result = await syncGameCatalog(client)

    expect(result.status).toBe("ready")
    expect(await getDatasetRecords("npc-encounters")).toHaveLength(
      npcEncountersPayload.length
    )
    expect(client.downloaded).not.toContain("characters")
    expect(await getDatasetRecords("characters")).toEqual([syncedCharacter])
  })

  it("stores one event-shops row per event, and is ready without the dataset", async () => {
    await syncGameCatalog(new FakeGameCatalogClient(createManifest()))
    expect(
      (await getDatasetRecords("event-shops")).map((record) => record.id)
    ).toEqual(["june-2026", "october-2026"])

    await resetDb()
    const manifest = createManifest()
    const result = await syncGameCatalog(
      new FakeGameCatalogClient({
        ...manifest,
        datasets: manifest.datasets.filter(
          (dataset) => dataset.key !== "event-shops"
        ),
      })
    )
    expect(result.status).toBe("ready")
    expect(await getDatasetRecords("event-shops")).toEqual([])
  })

  it("creates the v20 event-shops store for a client one version behind and keeps its other rows", async () => {
    const syncedCharacter = { id: "already-synced" }
    await seedDbMissingStore("event-shops", syncedCharacter)
    const client = new FakeGameCatalogClient(createManifest())

    const result = await syncGameCatalog(client)

    expect(result.status).toBe("ready")
    expect(await getDatasetRecords("event-shops")).toHaveLength(2)
    expect(client.downloaded).not.toContain("characters")
    expect(await getDatasetRecords("characters")).toEqual([syncedCharacter])
  })

  it("reports a malformed npc-encounters payload and keeps the stored rows", async () => {
    await syncGameCatalog(new FakeGameCatalogClient(createManifest()))
    const stored = await getDatasetRecords("npc-encounters")
    expect(stored).not.toHaveLength(0)

    // Through the real client, because the fake one does not validate.
    const manifest = createManifest({ "npc-encounters": "npc-encounters-h2" })
    const malformed = {
      version: manifest.version,
      schemaHash: manifest.schemaHash,
      gameVersion: manifest.gameVersion,
      sourceHash: manifest.sourceHash,
      datasetKey: "npc-encounters",
      datasetHash: "npc-encounters-h2",
      data: [
        ...npcEncountersPayload,
        {
          ...npcEncountersPayload[0],
          battles: [{ ...npcEncountersPayload[0]?.battles[0], count: 0 }],
        },
      ],
    }
    vi.stubGlobal(
      "fetch",
      vi.fn((url: URL) =>
        Promise.resolve(
          new Response(
            JSON.stringify(
              url.pathname.endsWith("/npc-encounters") ? malformed : manifest
            )
          )
        )
      )
    )

    try {
      await expect(
        syncGameCatalog(new GameCatalogHttpClient("http://localhost"))
      ).rejects.toThrow(/npc-encounters/)
    } finally {
      vi.unstubAllGlobals()
    }

    expect(await getDatasetRecords("npc-encounters")).toEqual(stored)
  })

  it("keys the incursions records by their MoW id", async () => {
    await syncGameCatalog(new FakeGameCatalogClient(createManifest()))
    const records = await getDatasetRecords("incursions")
    expect(records.map((record) => record.id).sort()).toEqual([
      "necroReanimator",
      "tauBroadside",
    ])
  })

  it("keys factions and damage-types by their game id", async () => {
    await syncGameCatalog(new FakeGameCatalogClient(createManifest()))
    expect(await getDatasetRecords("factions")).toEqual([
      expect.objectContaining({ id: "Ultramarines", alliance: "Imperial" }),
    ])
    expect(await getDatasetRecords("damage-types")).toEqual([
      expect.objectContaining({ id: "Flame", piercingRatio: 25 }),
    ])
  })

  it("is ready when the manifest does not list the optional horde-mode-tiers dataset", async () => {
    const manifest = createManifest()
    const withoutEstimate = {
      ...manifest,
      datasets: manifest.datasets.filter(
        (dataset) => dataset.key !== "horde-mode-tiers"
      ),
    }

    const result = await syncGameCatalog(
      new FakeGameCatalogClient(withoutEstimate)
    )

    expect(result.status).toBe("ready")
    expect(result.downloaded).not.toContain("horde-mode-tiers")
    expect(await getDatasetRecords("horde-mode-tiers")).toEqual([])
    expect(await hasCompleteGameCatalogCache()).toBe(true)
  })

  it("drops an optional dataset the manifest stops listing", async () => {
    const manifest = createManifest()
    await syncGameCatalog(new FakeGameCatalogClient(manifest))
    expect(await getDatasetRecords("horde-mode-tiers")).toHaveLength(1)

    const withdrawn = {
      ...manifest,
      sourceHash: "source-withdrawn",
      datasets: manifest.datasets.filter(
        (dataset) => dataset.key !== "horde-mode-tiers"
      ),
    }
    const result = await syncGameCatalog(new FakeGameCatalogClient(withdrawn))

    expect(result.status).toBe("ready")
    expect(result.removed).toEqual(["horde-mode-tiers"])
    expect(await getDatasetRecords("horde-mode-tiers")).toEqual([])
    expect(await getDatasetRecords("lre-battles")).toHaveLength(1)
    expect(await hasCompleteGameCatalogCache()).toBe(true)
  })

  it("refetches the manifest after an upgrade so a dataset the previous build skipped downloads", async () => {
    const manifest = createManifest()
    // `offers` is optional, so without the upgrade a 304 would read the cache as complete.
    await seedSyncedDbBeforeStores(
      ["horde-mode-tiers", "offers"],
      `"${manifest.sourceHash}"`
    )

    const client = new FakeGameCatalogClient(manifest, true)
    const result = await syncGameCatalog(client)

    expect(client.manifestRequests).toEqual([undefined])
    expect(client.downloaded).toEqual(["horde-mode-tiers", "offers"])
    expect(result.status).toBe("ready")
    expect(result.firstTime).toBe(false)
    expect(await getDatasetRecords("horde-mode-tiers")).toHaveLength(1)
    expect(await getDatasetRecords("offers")).not.toHaveLength(0)
  })

  it("only downloads datasets whose hash changed", async () => {
    await syncGameCatalog(new FakeGameCatalogClient(createManifest()))

    const client = new FakeGameCatalogClient(
      createManifest({ upgrades: "upgrades-h2" })
    )
    const result = await syncGameCatalog(client)

    expect(client.downloaded).toEqual(["upgrades"])
    expect(result.downloaded).toEqual(["upgrades"])
    expect(result.status).toBe("ready")
  })

  it("synchronizes a changed guild-raid-meta hash without re-downloading raid bosses", async () => {
    await syncGameCatalog(new FakeGameCatalogClient(createManifest()))

    const client = new FakeGameCatalogClient(
      createManifest({ "guild-raid-meta": "guild-raid-meta-h2" })
    )
    const result = await syncGameCatalog(client)

    expect(client.downloaded).toEqual(["guild-raid-meta"])
    expect(result.downloaded).toEqual(["guild-raid-meta"])
  })

  it("wipes and replaces a changed chunk's store (stale records removed)", async () => {
    await syncGameCatalog(new FakeGameCatalogClient(createManifest()))
    expect(
      (await getDatasetRecords("characters")).map((record) => record.id)
    ).toEqual(["c1"])

    // Re-sync with a changed characters hash and a different record set.
    const client = new FakeGameCatalogClient(
      createManifest({ characters: "characters-h2" }),
      false,
      {
        characters: [{ id: "c2", name: "Replacement" }],
      }
    )
    await syncGameCatalog(client)

    expect(client.downloaded).toEqual(["characters"])
    expect(
      (await getDatasetRecords("characters")).map((record) => record.id)
    ).toEqual(["c2"])
  })

  it("surfaces an error naming a failed dataset without wedging the cache", async () => {
    const client = new FakeGameCatalogClient(
      createManifest(),
      false,
      {},
      new Set(["mows"])
    )

    await expect(syncGameCatalog(client)).rejects.toThrow(/mows/)

    // The failed dataset is incomplete (so a retry re-downloads it); the others still landed.
    expect(await hasCompleteGameCatalogCache()).toBe(false)
    expect(await getDatasetRecords("mows")).toHaveLength(0)
    expect(await getDatasetRecords("characters")).toHaveLength(1)
  })

  it("leaves no guild-raid-meta row when validation rejects its download", async () => {
    const client = new FakeGameCatalogClient(
      createManifest(),
      false,
      {},
      new Set(["guild-raid-meta"])
    )

    await expect(syncGameCatalog(client)).rejects.toThrow(/guild-raid-meta/)

    expect(await getDatasetRecords("guild-raid-meta")).toHaveLength(0)
    expect(await hasCompleteGameCatalogCache()).toBe(false)
  })

  it("uses Dexie's own version-upgrade cascade to create a store a client is behind on, instead of wedging the sync", async () => {
    await seedDbMissingStore("lre-battles")

    const result = await syncGameCatalog(
      new FakeGameCatalogClient(createManifest())
    )

    expect(result.status).toBe("ready")
    expect(await hasCompleteGameCatalogCache()).toBe(true)
    expect((await getDatasetRecords("lre-battles"))[0]?.id).toBe(
      "emperLucius-alpha-1"
    )
  })

  it("creates the v5 `shops` store for a client seeded at v4 and populates it", async () => {
    await seedDbMissingStore("shops")

    const result = await syncGameCatalog(
      new FakeGameCatalogClient(createManifest())
    )

    expect(result.status).toBe("ready")
    expect(await hasCompleteGameCatalogCache()).toBe(true)
    expect(
      (await getDatasetRecords("shops")).map((row) => row.id).sort()
    ).toEqual(["crusade", "guild", "rogue-trader", "war"])
    // Other datasets seeded at v4 survive the upgrade.
    expect((await getDatasetRecords("characters"))[0]?.id).toBe("c1")
  })

  it("creates the v7 guild-raid-meta store for a client seeded at v6 and preserves earlier rows", async () => {
    await seedDbMissingStore("guild-raid-meta")

    const result = await syncGameCatalog(
      new FakeGameCatalogClient(createManifest())
    )

    expect(result.status).toBe("ready")
    expect((await getDatasetRecords("guild-raid-meta"))[0]?.id).toBe(
      "guild-raid-meta"
    )
    expect((await getDatasetRecords("characters"))[0]?.id).toBe("c1")
  })
})
