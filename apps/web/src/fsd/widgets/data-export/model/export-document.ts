import type { GoalDetail } from "@/entities/goal"
import type { ProjectSummary } from "@/entities/project"
import type { Team } from "@/entities/team"

import { buildCampaignProgress } from "./campaigns.records"
import type {
  CampaignInputs,
  ExportCampaignProgress,
} from "./campaigns.records"
import { buildCollection } from "./collection.records"
import type { CollectionInputs, ExportCollection } from "./collection.records"
import type { ExportNames } from "./export-names"
import type { ExportSection } from "./export-sections"
import { buildGoals } from "./goals.records"
import type { ExportGoal } from "./goals.records"
import { buildInventory } from "./inventory.records"
import type { ExportInventory, InventoryInputs } from "./inventory.records"
import { buildProjects } from "./projects.records"
import type { ExportProject } from "./projects.records"
import { buildTeams } from "./teams.records"
import type { ExportTeam } from "./teams.records"

export const exportFormatId = "tacticus-planner-export"
export const exportFormatVersion = 1

/**
 * One export, as the JSON file holds it and the CSV tables read it (design D2). Only ticked
 * sections are present. Within version 1 fields may be added, never renamed or removed.
 */
export type ExportDocument = {
  format: typeof exportFormatId
  version: typeof exportFormatVersion
  exportedAt: string
  appVersion: string | null
  rosterSyncedAt: string | null
  collection?: ExportCollection
  inventory?: ExportInventory
  goals?: ExportGoal[]
  projects?: ExportProject[]
  teams?: ExportTeam[]
  campaignProgress?: ExportCampaignProgress
}

/** Everything the sections read; a section's inputs are only read when it is ticked. */
export type ExportInputs = {
  collection: CollectionInputs
  inventory: InventoryInputs
  /** Active, paused and completed goals, then archived ones. */
  goals: readonly GoalDetail[]
  projects: readonly ProjectSummary[]
  teams: readonly Team[]
  campaigns: CampaignInputs
}

export type ExportMeta = {
  exportedAt: Date
  appVersion: string | null
  rosterSyncedAt: string | null
}

export function buildExportDocument(
  sections: readonly ExportSection[],
  inputs: ExportInputs,
  names: ExportNames,
  meta: ExportMeta
): ExportDocument {
  const has = (section: ExportSection) => sections.includes(section)
  return {
    format: exportFormatId,
    version: exportFormatVersion,
    exportedAt: meta.exportedAt.toISOString(),
    appVersion: meta.appVersion,
    rosterSyncedAt: meta.rosterSyncedAt,
    ...(has("collection") && {
      collection: buildCollection(inputs.collection, names),
    }),
    ...(has("inventory") && {
      inventory: buildInventory(inputs.inventory, names),
    }),
    ...(has("goals") && {
      goals: buildGoals(inputs.goals, inputs.projects, names),
    }),
    ...(has("projects") && { projects: buildProjects(inputs.projects) }),
    ...(has("teams") && { teams: buildTeams(inputs.teams, names) }),
    ...(has("campaignProgress") && {
      campaignProgress: buildCampaignProgress(inputs.campaigns, names),
    }),
  }
}

/** The JSON file's text: the document, indented for reading. */
export function exportJson(document: ExportDocument): string {
  return `${JSON.stringify(document, null, 2)}\n`
}
