import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import type {
  CharacterStorageModel,
  EquipmentStorageModel,
  MowStorageModel,
  UpgradeStorageModel,
} from "@workspace/game-catalog"

import { goalQueries } from "@/entities/goal"
import {
  battleProgressQueries,
  campaignEventProgressQueries,
} from "@/entities/player-data-override"
import { projectQueries } from "@/entities/project"
import { teamQueries } from "@/entities/team"
import { combineReadStates, readyData, useQueryReadState } from "@/shared/lib"
import type { ReadState } from "@/shared/lib"
import { toById, useCatalogDataset, usePlayerChunk } from "@/shared/local-data"
import { usePlayerDataStatus } from "@/shared/player-data-status"

import { buildCampaignProgress } from "./campaigns.records"
import type { ExportInputs } from "./export-document"
import { idNames } from "./export-names"
import type { ExportSection } from "./export-sections"

export type SectionStatus = ReadState<unknown>["status"]

/** What each section holds, for the dialog's count lines. */
export type ExportCounts = {
  characters: number
  mows: number
  lockedUnits: number
  upgrades: number
  equipment: number
  goals: number
  archivedGoals: number
  projects: number
  teams: number
  campaigns: number
}

export type ExportInputsState = {
  /** False only when the characters read finished and found no stored chunk (the roster never
   *  synced); while that read loads or fails, the roster sections show that state instead. */
  rosterSynced: boolean
  /** When player data last synced, or null. */
  rosterSyncedAt: string | null
  status: Record<ExportSection, SectionStatus>
  /** Re-reads whatever failed for one section. */
  retry: (section: ExportSection) => void
  counts: ExportCounts
  /** The inputs read so far, empty where a read is not ready; complete for every ready section. */
  inputs: ExportInputs
  /** The catalog maps the name resolvers read. */
  catalog: ExportCatalog
}

type ExportCatalog = {
  characters: ReadonlyMap<string, CharacterStorageModel>
  mows: ReadonlyMap<string, MowStorageModel>
  upgrades: ReadonlyMap<string, UpgradeStorageModel>
  equipment: ReadonlyMap<string, EquipmentStorageModel>
}

const EMPTY_MAP = new Map<never, never>()

/** Per-battle medals only add detail: while that read fails the section still exports, with medals
 *  left empty. */
function optional<T>(state: ReadState<T>): ReadState<T | null> {
  return state.status === "error"
    ? { status: "ready", data: null, retry: state.retry }
    : state
}

/**
 * Everything the export dialog reads (design D3), subscribed only while the dialog is mounted. Local
 * reads and server queries go through their shared query keys, so data another page already loaded
 * is reused.
 */
export function useExportInputs(): ExportInputsState {
  const { lastSyncedAt } = usePlayerDataStatus()

  const characters = usePlayerChunk("characters")
  const mows = usePlayerChunk("mows")
  const shards = usePlayerChunk("inventory-shards")
  const upgradesChunk = usePlayerChunk("inventory-upgrades")
  const items = usePlayerChunk("inventory-items")
  const inventory = usePlayerChunk("inventory")
  const campaignProgress = usePlayerChunk("campaign-progress")
  const eventProgress = usePlayerChunk("campaign-events-progress")

  const catalogCharacters = useCatalogDataset("characters", toById)
  const catalogMows = useCatalogDataset("mows", toById)
  const catalogUpgrades = useCatalogDataset("upgrades", toById)
  const catalogEquipment = useCatalogDataset("equipment", toById)
  const definitions = useCatalogDataset("campaign-definitions")
  const battles = useCatalogDataset("campaign-battles")

  const goals = useQueryReadState(useQuery(goalQueries.list(false)))
  const archivedGoals = useQueryReadState(useQuery(goalQueries.list(true)))
  const projects = useQueryReadState(useQuery(projectQueries.list()))
  const teams = useQueryReadState(useQuery(teamQueries.list()))
  // Required: saved event progress decides an event row's battles, challenges and whether it exists.
  const eventOverrides = useQueryReadState(
    useQuery(campaignEventProgressQueries.current())
  )
  const battleOverrides = optional(
    useQueryReadState(useQuery(battleProgressQueries.current()))
  )

  // The characters read decides whether the roster sections exist at all (`rosterSynced`), so
  // each of them waits on it and shows its failure.
  const sectionStates: Record<ExportSection, ReadState<unknown>> = {
    collection: combineReadStates(
      characters,
      mows,
      shards,
      catalogCharacters,
      catalogMows
    ),
    inventory: combineReadStates(
      characters,
      upgradesChunk,
      items,
      inventory,
      catalogUpgrades,
      catalogEquipment
    ),
    goals: combineReadStates(goals, archivedGoals, projects),
    projects,
    teams,
    campaignProgress: combineReadStates(
      characters,
      campaignProgress,
      eventProgress,
      definitions,
      battles,
      eventOverrides,
      battleOverrides
    ),
  }

  const catalog = useMemo(
    (): ExportCatalog => ({
      characters: readyData(catalogCharacters) ?? EMPTY_MAP,
      mows: readyData(catalogMows) ?? EMPTY_MAP,
      upgrades: readyData(catalogUpgrades) ?? EMPTY_MAP,
      equipment: readyData(catalogEquipment) ?? EMPTY_MAP,
    }),
    [catalogCharacters, catalogMows, catalogUpgrades, catalogEquipment]
  )

  const charactersData = readyData(characters) ?? null
  const mowsData = readyData(mows) ?? null
  const shardsData = readyData(shards) ?? null
  const upgradesData = readyData(upgradesChunk) ?? null
  const itemsData = readyData(items) ?? null
  const goalList = readyData(goals)?.goals ?? []
  const archivedList = readyData(archivedGoals)?.goals ?? []
  const projectList = readyData(projects)?.projects ?? []
  const teamList = readyData(teams)?.teams ?? []
  const campaignData = readyData(campaignProgress) ?? null
  const eventData = readyData(eventProgress) ?? null

  const inputs: ExportInputs = {
    collection: {
      characters: charactersData,
      mows: mowsData,
      shards: shardsData,
      catalogCharacters: catalog.characters,
      catalogMows: catalog.mows,
    },
    inventory: {
      upgrades: upgradesData,
      items: itemsData,
      inventory: readyData(inventory) ?? null,
      catalogUpgrades: catalog.upgrades,
      catalogEquipment: catalog.equipment,
    },
    goals: [...goalList, ...archivedList],
    projects: projectList,
    teams: teamList,
    campaigns: {
      definitions: readyData(definitions) ?? [],
      battles: readyData(battles) ?? [],
      progress: campaignData,
      eventProgress: eventData,
      eventOverrides: readyData(eventOverrides)?.progress ?? [],
      battleOverrides: readyData(battleOverrides)?.battles ?? null,
    },
  }

  // The count matches the rows the file will hold: one per campaign and per event tier.
  const campaignRows =
    sectionStates.campaignProgress.status === "ready"
      ? buildCampaignProgress(inputs.campaigns, idNames)
      : null

  const owned = new Set([
    ...(charactersData ?? []).map((unit) => unit.unitId),
    ...(mowsData ?? []).map((unit) => unit.unitId),
  ])

  return {
    rosterSynced: characters.status !== "ready" || charactersData !== null,
    rosterSyncedAt: lastSyncedAt,
    status: {
      collection: sectionStates.collection.status,
      inventory: sectionStates.inventory.status,
      goals: sectionStates.goals.status,
      projects: sectionStates.projects.status,
      teams: sectionStates.teams.status,
      campaignProgress: sectionStates.campaignProgress.status,
    },
    retry: (section) => sectionStates[section].retry(),
    counts: {
      characters: charactersData?.length ?? 0,
      mows: mowsData?.length ?? 0,
      lockedUnits: (shardsData ?? []).filter(
        (entry) =>
          !owned.has(entry.unitId) &&
          (entry.amount > 0 || entry.mythicAmount > 0)
      ).length,
      upgrades: (upgradesData ?? []).filter((entry) => entry.amount > 0).length,
      equipment: (itemsData ?? []).filter((entry) => entry.amount > 0).length,
      goals: goalList.length + archivedList.length,
      archivedGoals: archivedList.length,
      projects: projectList.length,
      teams: teamList.length,
      campaigns: campaignRows
        ? campaignRows.campaigns.length + campaignRows.eventCampaigns.length
        : 0,
    },
    inputs,
    catalog,
  }
}
