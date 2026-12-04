import type {
  CharacterStorageModel,
  MowStorageModel,
} from "@workspace/game-catalog"
import {
  progressionRarity,
  progressionStarsIndex,
} from "@workspace/game-domain"
import type { Alliance, Rank, Rarity } from "@workspace/game-domain"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import { byName } from "./export-names"
import type { ExportNames } from "./export-names"

export type ExportUnitKind = "character" | "mow"

/** One unit of the Collection section; progression fields are null for a unit not owned yet. */
export type ExportUnit = {
  kind: ExportUnitKind
  unitId: string
  name: string
  factionId: string | null
  factionName: string | null
  alliance: Alliance | null
  owned: boolean
  rarity: Rarity | null
  /** The star step's id, e.g. "RedFourStars". */
  stars: string | null
  /** The star step on a 0–14 scale (None … MythicWings), for sorting. */
  starsLevel: number | null
  /** Characters only. */
  rank: Rank | null
  level: number | null
  xp: number | null
  shards: number
  mythicShards: number
  /** Active then passive for a character, primary then secondary for a MoW. */
  abilities: { abilityId: string; level: number }[]
  /** Upgrades applied at the current rank, 0–6; characters only. */
  upgradesApplied: number | null
  /** Characters only. */
  equipment: {
    slotId: string
    equipmentId: string
    name: string
    level: number
  }[]
}

export type ExportCollection = {
  characters: ExportUnit[]
  mows: ExportUnit[]
  /** Units the player does not own yet but holds shards for. */
  lockedUnits: ExportUnit[]
}

export type CollectionInputs = {
  characters: PlayerDataChunkDto<"characters"> | null
  mows: PlayerDataChunkDto<"mows"> | null
  shards: PlayerDataChunkDto<"inventory-shards"> | null
  catalogCharacters: ReadonlyMap<string, CharacterStorageModel>
  catalogMows: ReadonlyMap<string, MowStorageModel>
}

type CatalogUnit = Pick<CharacterStorageModel, "faction" | "alliance">

function identity(
  kind: ExportUnitKind,
  unitId: string,
  catalog: CatalogUnit | undefined,
  names: ExportNames
) {
  return {
    kind,
    unitId,
    name: names.unit(kind, unitId),
    factionId: catalog?.faction ?? null,
    factionName: catalog ? names.faction(catalog.faction) : null,
    alliance: catalog?.alliance ?? null,
  }
}

type OwnedUnit = PlayerDataChunkDto<"mows">[number]

function ownedFields(unit: OwnedUnit) {
  return {
    owned: true,
    rarity: progressionRarity(unit.progressionIndex),
    stars: unit.progressionIndex.slice(unit.progressionIndex.indexOf(":") + 1),
    starsLevel: progressionStarsIndex(unit.progressionIndex),
    level: unit.xpLevel,
    xp: unit.xp,
    shards: unit.shards,
    mythicShards: unit.mythicShards,
    abilities: unit.abilities.map(({ abilityId, level }) => ({
      abilityId,
      level,
    })),
  }
}

const sortUnits = byName<ExportUnit>(
  (unit) => unit.name,
  (unit) => unit.unitId
)

/** The Collection section: owned characters and MoWs, then units with shards but not owned. */
export function buildCollection(
  inputs: CollectionInputs,
  names: ExportNames
): ExportCollection {
  const characters = (inputs.characters ?? [])
    .map((unit): ExportUnit => ({
      ...identity(
        "character",
        unit.unitId,
        inputs.catalogCharacters.get(unit.unitId),
        names
      ),
      ...ownedFields(unit),
      rank: unit.rank,
      // Distinct slots, as the planner and the API count them.
      upgradesApplied: new Set(unit.appliedUpgradeSlots).size,
      equipment: unit.equippedItems.map((item) => ({
        slotId: item.slotId,
        equipmentId: item.equipmentId,
        name: names.equipment(item.equipmentId),
        level: item.level,
      })),
    }))
    .toSorted(sortUnits)

  const mows = (inputs.mows ?? [])
    .map((unit): ExportUnit => ({
      ...identity(
        "mow",
        unit.unitId,
        inputs.catalogMows.get(unit.unitId),
        names
      ),
      ...ownedFields(unit),
      rank: null,
      upgradesApplied: null,
      equipment: [],
    }))
    .toSorted(sortUnits)

  // A unit counts as locked only when the roster has no unlocked entry for it.
  const owned = new Set(
    [...(inputs.characters ?? []), ...(inputs.mows ?? [])].map(
      (unit) => unit.unitId
    )
  )
  const lockedUnits = (inputs.shards ?? [])
    .filter((entry) => !owned.has(entry.unitId))
    .filter((entry) => entry.amount > 0 || entry.mythicAmount > 0)
    .map((entry): ExportUnit => {
      const mow = inputs.catalogMows.get(entry.unitId)
      const kind: ExportUnitKind = mow ? "mow" : "character"
      return {
        ...identity(
          kind,
          entry.unitId,
          mow ?? inputs.catalogCharacters.get(entry.unitId),
          names
        ),
        owned: false,
        rarity: null,
        stars: null,
        starsLevel: null,
        rank: null,
        level: null,
        xp: null,
        shards: entry.amount,
        mythicShards: entry.mythicAmount,
        abilities: [],
        upgradesApplied: null,
        equipment: [],
      }
    })
    .toSorted(sortUnits)

  return { characters, mows, lockedUnits }
}
