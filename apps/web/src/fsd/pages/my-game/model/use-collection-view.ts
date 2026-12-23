import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import { useIsAuthenticated } from "@azure/msal-react"
import type { CharacterStorageModel } from "@workspace/game-catalog"
import { maxReleasedRankForProgression } from "@workspace/game-domain"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import {
  inventoryBaseUpgrades,
  mapCharacterStorageToDomain,
  rankUpReadiness,
  useUpgradesById,
} from "@/entities/rank-lookup"
import type { UpgradesById } from "@/entities/rank-lookup"
import { combineReadStates } from "@/shared/lib"
import type { ReadState } from "@/shared/lib"
import { toById, useCatalogDataset, usePlayerChunk } from "@/shared/local-data"
import { useUnitSearchNames } from "@/shared/unit-name"
import {
  mowPowerAt,
  rosterCharacterPower,
  useUnitPowerContext,
} from "@/shared/unit-power"
import type { UnitPowerContext } from "@/shared/unit-power"

import {
  collectionQuickFilters,
  defaultCollectionQuery,
} from "./collection-query"
import type { CollectionQuery, CollectionQuickFilter } from "./collection-query"
import { ascensionLadder } from "./collection-quick-filters"
import { buildCollectionView, toFactionRelease } from "./collection-view"
import type {
  CollectionCatalog,
  CollectionPower,
  CollectionRoster,
  CollectionView,
} from "./collection-view"
import { NO_GOALS } from "./use-collection-goals"
import type { CollectionGoalsState } from "./use-collection-goals"
import { NO_TEAMS } from "./use-collection-teams"
import type { CollectionTeamsState } from "./use-collection-teams"

/**
 * Whether a quick filter can be offered: `needsRoster` without a synced roster, `needsInventory`
 * while the inventory it reads has not synced or could not be read, `failed` when its catalog data
 * could not be loaded, `loading` while either is still being read, `currentOnly` while a stored
 * roster is listed (its ranks and slots are not the synced roster and inventory the filter reads).
 */
export type QuickFilterAvailability =
  | "available"
  | "loading"
  | "needsRoster"
  | "needsInventory"
  | "currentOnly"
  | "failed"

export type CollectionViewState =
  | { status: "loading" }
  | { status: "catalogError"; retry: () => void }
  | {
      status: "ready"
      view: CollectionView
      quickFilters: Record<CollectionQuickFilter, QuickFilterAvailability>
      retry: () => void
    }

/** Quick filters that read only the roster and the catalog's units, so need no extra data. */
const rosterOnlyQuickFilters = new Set<CollectionQuickFilter>([
  "needToAscend",
  "needToLevel",
  "missingEquipment",
  "abilitiesBehindLevel",
])

/** A stored roster listed in place of the synced one (compare mode's "to" snapshot, or a roster
 *  shared by link). */
export interface CollectionRosterOverride {
  characters: PlayerDataChunkDto<"characters">
  mows: PlayerDataChunkDto<"mows">
}

const ANONYMOUS: CollectionRoster = { state: "anonymous" }
const ROSTER_ERROR: CollectionRoster = { state: "error" }

/**
 * The Collection page's data: the catalog plus, for a signed-in user, their synced roster and
 * unowned-unit shard inventory, listed through `query`. A sync that lands while the page is open
 * refreshes the reads it wrote, re-rendering it with the new roster. Only a catalog failure blocks
 * the page; a roster failure still lists the catalog (`rosterState: "error"`), and the quick
 * filters' own data (ascension costs, orbs, upgrade recipes and inventory) only gates those
 * filters. `retry` re-issues the reads.
 */
export function useCollectionView(
  query: CollectionQuery = defaultCollectionQuery,
  /** Lists this stored roster (a snapshot's, or one shared by link) in place of the synced one. */
  rosterOverride?: CollectionRosterOverride,
  /** The player's teams, which the Teams filter reads (see `useCollectionTeams`). */
  teams: CollectionTeamsState = NO_TEAMS,
  /** The units with goals, which the Has goals filter reads (see `useCollectionGoals`). */
  goals: CollectionGoalsState = NO_GOALS
): CollectionViewState {
  const { t, i18n } = useTranslation(["factions", "characters", "mows"])
  const searchNamesOf = useUnitSearchNames()
  const isAuthenticated = useIsAuthenticated()
  const catalogRead = combineReadStates(
    useCatalogDataset("characters"),
    useCatalogDataset("mows"),
    useCatalogDataset("unlock-shard-costs"),
    useCatalogDataset("equipment", toById)
  )
  // Signed out, the player chunks are not consulted (sign-out deletes the player database anyway).
  const rosterRead = combineReadStates(
    usePlayerChunk("characters"),
    usePlayerChunk("mows"),
    usePlayerChunk("inventory-shards")
  )
  const ladderRead = useCatalogDataset("ascension-costs", ascensionLadder)
  const upgradesRead = useUpgradesById()
  const inventoryRead = usePlayerChunk("inventory")
  const inventoryUpgradesRead = usePlayerChunk("inventory-upgrades")
  const unitPowerRead = useUnitPowerContext()
  const factionsRead = useCatalogDataset("factions", toFactionRelease)

  const [characters, mows, unlockShardCosts, equipmentRarity] =
    catalogRead.status === "ready" ? catalogRead.data : []
  const [playerCharacters, playerMows, shards] =
    rosterRead.status === "ready" ? rosterRead.data : []
  const ladder = ladderRead.status === "ready" ? ladderRead.data : undefined
  const orbs =
    inventoryRead.status === "ready" ? inventoryRead.data?.orbs : undefined

  // Keyed on each dataset (each referentially stable while unchanged), not on the combined tuples.
  const catalog = useMemo<CollectionCatalog | undefined>(
    () =>
      characters && mows && unlockShardCosts && equipmentRarity
        ? { characters, mows, unlockShardCosts, equipmentRarity }
        : undefined,
    [characters, mows, unlockShardCosts, equipmentRarity]
  )
  const rosterStatus = isAuthenticated ? rosterRead.status : "anonymous"
  const roster = useMemo<CollectionRoster | undefined>(() => {
    // A stored roster (a snapshot, or a roster shared by link) lists for any visitor.
    if (rosterOverride) {
      return {
        state: "signedIn",
        characters: rosterOverride.characters,
        mows: rosterOverride.mows,
        shards: undefined,
      }
    }
    if (rosterStatus === "anonymous") return ANONYMOUS
    if (rosterStatus === "error") return ROSTER_ERROR
    if (rosterStatus === "loading") return undefined
    return {
      state: "signedIn",
      characters: playerCharacters ?? undefined,
      mows: playerMows ?? undefined,
      shards: shards ?? undefined,
    }
  }, [rosterStatus, rosterOverride, playerCharacters, playerMows, shards])
  const rosterAvailable =
    roster?.state === "signedIn" &&
    roster.characters !== undefined &&
    roster.mows !== undefined

  const overridden = rosterOverride !== undefined
  const quickFilters = useMemo(() => {
    const progression = availability(rosterAvailable, ladderRead, inventoryRead)
    const rankUp = availability(
      rosterAvailable,
      upgradesRead,
      inventoryUpgradesRead
    )
    return Object.fromEntries(
      collectionQuickFilters.map((quick) => [
        quick,
        rosterOnlyQuickFilters.has(quick)
          ? rosterAvailable
            ? "available"
            : "needsRoster"
          : overridden
            ? "currentOnly"
            : quick === "readyToRankUp"
              ? rankUp
              : progression,
      ])
    ) as Record<CollectionQuickFilter, QuickFilterAvailability>
  }, [
    overridden,
    rosterAvailable,
    ladderRead,
    inventoryRead,
    upgradesRead,
    inventoryUpgradesRead,
  ])
  const quickStatus = query.quick ? quickFilters[query.quick] : undefined
  const teamsStatus = query.teams.length > 0 ? teams.status : undefined
  const goalsStatus = query.hasGoals ? goals.status : undefined
  // A quick filter that cannot be offered does not narrow the list; one still loading holds it.
  // Picked teams, or goals, that are unavailable (signed out, unreadable) do not narrow it either;
  // while they load they hold it.
  const effectiveQuery = useMemo(() => {
    const quickDropped =
      query.quick !== null &&
      quickStatus !== "available" &&
      quickStatus !== "loading"
    const teamsDropped = teamsStatus === "unavailable"
    const goalsDropped = goalsStatus === "unavailable"
    if (!quickDropped && !teamsDropped && !goalsDropped) return query
    return {
      ...query,
      ...(quickDropped ? { quick: null } : {}),
      ...(teamsDropped ? { teams: [] } : {}),
      ...(goalsDropped ? { hasGoals: false } : {}),
    }
  }, [query, quickStatus, teamsStatus, goalsStatus])
  const teamList = teams.status === "ready" ? teams.teams : undefined
  const goalUnitIds = goals.status === "ready" ? goals.unitIds : undefined

  const upgradesById =
    upgradesRead.status === "ready" ? upgradesRead.data : undefined
  const inventoryUpgrades =
    inventoryUpgradesRead.status === "ready"
      ? inventoryUpgradesRead.data
      : undefined
  // Read for every view, not only while the chip is picked: each chip shows its count.
  const rankUpReady = useMemo(
    () =>
      characters && upgradesById && inventoryUpgrades
        ? readyToRankUp(
            characters,
            playerCharacters ?? [],
            inventoryUpgrades,
            upgradesById
          )
        : undefined,
    [characters, playerCharacters, inventoryUpgrades, upgradesById]
  )

  const reads = orderReads(effectiveQuery)
  const unitPower =
    unitPowerRead.status === "ready" ? unitPowerRead.data : undefined
  const power = useMemo(
    () => (reads.power && unitPower ? collectionPower(unitPower) : undefined),
    [reads.power, unitPower]
  )
  // If the release dates cannot be read the faction groups fall back to alliance, then name.
  const factionRelease =
    factionsRead.status === "ready" ? factionsRead.data : undefined
  const orderLoading = waitsOnOrder(reads, {
    power: unitPowerRead.status,
    factions: factionsRead.status,
  })

  const retry = () => {
    catalogRead.retry()
    rosterRead.retry()
    ladderRead.retry()
    upgradesRead.retry()
    inventoryRead.retry()
    inventoryUpgradesRead.retry()
    unitPowerRead.retry()
    factionsRead.retry()
  }

  const view = useMemo(() => {
    if (!catalog || !roster) return undefined
    return buildCollectionView(
      catalog,
      roster,
      {
        // Falls back to the catalog name read with this catalog, so an untranslated unit never
        // shows (or sorts by) its raw id.
        unitName: (kind, id, fallback) =>
          t(`${kind === "character" ? "characters" : "mows"}:${id}`, {
            defaultValue: fallback,
          }),
        factionName: (id) => t(`factions:${id}`, { defaultValue: id }),
        searchNames: searchNamesOf,
        locale: i18n.language,
      },
      effectiveQuery,
      {
        ladder,
        orbs,
        rankUpReady,
        power,
        factionRelease,
        teams: teamList,
        goalUnitIds,
      }
    )
  }, [
    catalog,
    roster,
    t,
    searchNamesOf,
    i18n.language,
    effectiveQuery,
    ladder,
    orbs,
    rankUpReady,
    power,
    factionRelease,
    teamList,
    goalUnitIds,
  ])

  if (catalogRead.status === "error") return { status: "catalogError", retry }
  if (
    !view ||
    quickStatus === "loading" ||
    teamsStatus === "loading" ||
    goalsStatus === "loading" ||
    orderLoading
  )
    return { status: "loading" }
  return { status: "ready", view, quickFilters, retry }
}

interface OrderReads {
  power: boolean
  factions: boolean
}

/**
 * The optional reads the list's order waits for: power for the Power sort and the Faction power
 * order, and the factions' release dates for every faction order (ties break on them). Other
 * orders never wait on (or recompute for) them.
 */
function orderReads(query: CollectionQuery): OrderReads {
  const factions = query.group === "faction"
  return {
    power:
      query.sort === "power" || (factions && query.factionOrder === "power"),
    factions,
  }
}

/** Whether a read the order needs is still loading. */
function waitsOnOrder(
  reads: OrderReads,
  status: Record<keyof OrderReads, ReadState<unknown>["status"]>
): boolean {
  return (
    (reads.power && status.power === "loading") ||
    (reads.factions && status.factions === "loading")
  )
}

/** The Power sort's and Faction power order's figures: the in-game power, equipped items included. */
function collectionPower(context: UnitPowerContext): CollectionPower {
  return {
    character: (record) => rosterCharacterPower(record, context),
    mow: (record) =>
      mowPowerAt(
        record.unitId,
        {
          progression: record.progressionIndex,
          primaryAbilityLevel: record.abilities[0]?.level ?? 1,
          secondaryAbilityLevel: record.abilities[1]?.level ?? 1,
        },
        context
      ),
  }
}

/** A quick filter's availability from the catalog data and the inventory chunk it reads. */
function availability(
  rosterAvailable: boolean,
  catalogData: ReadState<unknown>,
  inventory: ReadState<unknown>
): QuickFilterAvailability {
  if (!rosterAvailable) return "needsRoster"
  if (catalogData.status === "error") return "failed"
  if (inventory.status === "error") return "needsInventory"
  if (catalogData.status === "loading" || inventory.status === "loading")
    return "loading"
  return inventory.data != null ? "available" : "needsInventory"
}

/** The owned characters below their rarity's maximum rank whose current rank the inventory can
 *  finish (see `rankUpReadiness`). */
function readyToRankUp(
  characters: readonly CharacterStorageModel[],
  playerCharacters: PlayerDataChunkDto<"characters">,
  inventoryUpgrades: PlayerDataChunkDto<"inventory-upgrades">,
  upgradesById: UpgradesById
): ReadonlySet<string> {
  const catalogById = new Map(characters.map((unit) => [unit.id, unit]))
  const ownedBase = inventoryBaseUpgrades(
    inventoryUpgrades.map((entry) => ({
      id: entry.upgradeId,
      amount: entry.amount,
    })),
    upgradesById
  )
  const ready = new Set<string>()
  for (const record of playerCharacters) {
    const character = catalogById.get(record.unitId)
    if (
      character &&
      record.rank !== maxReleasedRankForProgression(record.progressionIndex) &&
      rankUpReadiness(
        mapCharacterStorageToDomain(character),
        record.rank,
        record.appliedUpgradeSlots,
        ownedBase,
        upgradesById
      )
    ) {
      ready.add(record.unitId)
    }
  }
  return ready
}
