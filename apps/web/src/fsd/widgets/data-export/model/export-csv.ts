import type { ExportCampaign } from "./campaigns.records"
import type { ExportUnit } from "./collection.records"
import type { ExportDocument } from "./export-document"
import type { ExportSection } from "./export-sections"
import type { ExportGoal } from "./goals.records"
import type {
  ExportEquipment,
  ExportResource,
  ExportUpgrade,
} from "./inventory.records"
import type { ExportProject } from "./projects.records"
import type { ExportTeam } from "./teams.records"

/** The CSV tables, in the order a zip lists them. */
const csvTables = [
  "units",
  "upgrades",
  "equipment",
  "resources",
  "goals",
  "projects",
  "teams",
  "campaigns",
] as const

export type CsvTable = (typeof csvTables)[number]

const tablesBySection: Record<ExportSection, readonly CsvTable[]> = {
  collection: ["units"],
  inventory: ["upgrades", "equipment", "resources"],
  goals: ["goals"],
  projects: ["projects"],
  teams: ["teams"],
  campaignProgress: ["campaigns"],
}

/** The tables a CSV export of these sections writes, in zip order. */
export function csvTablesFor(sections: readonly ExportSection[]): CsvTable[] {
  const tables = new Set(
    sections.flatMap((section) => tablesBySection[section])
  )
  return csvTables.filter((table) => tables.has(table))
}

export type CsvCell = string | number | boolean | null

/** Text a spreadsheet would read as a formula (spec: CSV cells cannot run as formulas). */
const FORMULA_START = /^[=+\-@\t\r]/
const NEEDS_QUOTES = /[",\r\n]/

/** One cell as RFC 4180 text: numbers and booleans as they are, text guarded and quoted as needed. */
export function csvCell(value: CsvCell): string {
  if (value === null) return ""
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value)
  }
  const text = FORMULA_START.test(value) ? `'${value}` : value
  return NEEDS_QUOTES.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

const BOM = "\uFEFF"

/** A whole CSV file: byte-order mark, header row, then rows, each ending in CRLF. */
export function csvText(
  header: readonly string[],
  rows: readonly (readonly CsvCell[])[]
): string {
  const lines = [header, ...rows].map(
    (cells) => `${cells.map(csvCell).join(",")}\r\n`
  )
  return `${BOM}${lines.join("")}`
}

/** Every column key; each has a header text under `dataExport.columns`. */
export type CsvColumn =
  | "kind"
  | "unitId"
  | "name"
  | "factionId"
  | "faction"
  | "alliance"
  | "owned"
  | "rarity"
  | "stars"
  | "starsLevel"
  | "rank"
  | "level"
  | "xp"
  | "shards"
  | "mythicShards"
  | "abilityLevels"
  | "upgradesApplied"
  | "equipment"
  | "equipmentIds"
  | "equipmentLevels"
  | "upgradeId"
  | "amount"
  | "equipmentId"
  | "slot"
  | "resource"
  | "resourceId"
  | "goalId"
  | "unit"
  | "goalType"
  | "status"
  | "priority"
  | "from"
  | "to"
  | "projects"
  | "projectIds"
  | "notes"
  | "createdAt"
  | "updatedAt"
  | "projectId"
  | "description"
  | "color"
  | "isDefault"
  | "targetKind"
  | "targetEventId"
  | "goalCount"
  | "teamId"
  | "position"
  | "modes"
  | "characters"
  | "characterIds"
  | "flexStartIndex"
  | "mows"
  | "mowIds"
  | "mowFlexStartIndex"
  | "incursionMows"
  | "incursionMowIds"
  | "campaignGroupId"
  | "rarityCap"
  | "survivalEventKey"
  | "campaignId"
  | "type"
  | "battlesCompleted"
  | "battlesTotal"
  | "percent"
  | "medals"
  | "maxMedals"
  | "challengesCompleted"
  | "challengesTotal"

const list = (values: readonly (string | number)[]) => values.join("; ")

type Column<T> = readonly [key: CsvColumn, cell: (row: T) => CsvCell]

const unitColumns: readonly Column<ExportUnit>[] = [
  ["kind", (unit) => unit.kind],
  ["unitId", (unit) => unit.unitId],
  ["name", (unit) => unit.name],
  ["factionId", (unit) => unit.factionId],
  ["faction", (unit) => unit.factionName],
  ["alliance", (unit) => unit.alliance],
  ["owned", (unit) => unit.owned],
  ["rarity", (unit) => unit.rarity],
  ["stars", (unit) => unit.stars],
  ["starsLevel", (unit) => unit.starsLevel],
  ["rank", (unit) => unit.rank],
  ["level", (unit) => unit.level],
  ["xp", (unit) => unit.xp],
  ["shards", (unit) => unit.shards],
  ["mythicShards", (unit) => unit.mythicShards],
  ["abilityLevels", (unit) => list(unit.abilities.map(({ level }) => level))],
  ["upgradesApplied", (unit) => unit.upgradesApplied],
  ["equipment", (unit) => list(unit.equipment.map(({ name }) => name))],
  [
    "equipmentIds",
    (unit) => list(unit.equipment.map(({ equipmentId }) => equipmentId)),
  ],
  ["equipmentLevels", (unit) => list(unit.equipment.map(({ level }) => level))],
]

const upgradeColumns: readonly Column<ExportUpgrade>[] = [
  ["upgradeId", (row) => row.upgradeId],
  ["name", (row) => row.name],
  ["rarity", (row) => row.rarity],
  ["amount", (row) => row.amount],
]

const equipmentColumns: readonly Column<ExportEquipment>[] = [
  ["equipmentId", (row) => row.equipmentId],
  ["name", (row) => row.name],
  ["slot", (row) => row.slot],
  ["rarity", (row) => row.rarity],
  ["level", (row) => row.level],
  ["amount", (row) => row.amount],
]

const resourceColumns: readonly Column<ExportResource>[] = [
  ["resource", (row) => row.resource],
  ["resourceId", (row) => row.id],
  ["alliance", (row) => row.alliance],
  ["rarity", (row) => row.rarity],
  ["amount", (row) => row.amount],
]

const goalColumns: readonly Column<ExportGoal>[] = [
  ["goalId", (goal) => goal.goalId],
  ["kind", (goal) => goal.unitKind],
  ["unitId", (goal) => goal.unitId],
  ["unit", (goal) => goal.unitName],
  ["goalType", (goal) => goal.goalType],
  ["status", (goal) => goal.status],
  ["priority", (goal) => goal.priority],
  ["from", (goal) => goal.from],
  ["to", (goal) => goal.to],
  ["projects", (goal) => list(goal.projectNames)],
  ["projectIds", (goal) => list(goal.projectIds)],
  ["notes", (goal) => goal.notes],
  ["createdAt", (goal) => goal.createdAt],
  ["updatedAt", (goal) => goal.updatedAt],
]

const projectColumns: readonly Column<ExportProject>[] = [
  ["projectId", (project) => project.projectId],
  ["name", (project) => project.name],
  ["description", (project) => project.description],
  ["color", (project) => project.color],
  ["status", (project) => project.status],
  ["isDefault", (project) => project.isDefault],
  ["targetKind", (project) => project.target?.kind ?? null],
  ["targetEventId", (project) => project.target?.eventId ?? null],
  ["goalCount", (project) => project.goalCount],
  ["createdAt", (project) => project.createdAt],
  ["updatedAt", (project) => project.updatedAt],
]

const teamColumns: readonly Column<ExportTeam>[] = [
  ["teamId", (team) => team.teamId],
  ["position", (team) => team.position],
  ["name", (team) => team.name],
  ["modes", (team) => list(team.modes)],
  ["characters", (team) => list(team.characters.map(({ name }) => name))],
  ["characterIds", (team) => list(team.characters.map(({ unitId }) => unitId))],
  ["flexStartIndex", (team) => team.flexStartIndex],
  ["mows", (team) => list(team.mows.map(({ name }) => name))],
  ["mowIds", (team) => list(team.mows.map(({ unitId }) => unitId))],
  ["mowFlexStartIndex", (team) => team.mowFlexStartIndex],
  ["incursionMows", (team) => list(team.incursionMows.map(({ name }) => name))],
  [
    "incursionMowIds",
    (team) => list(team.incursionMows.map(({ unitId }) => unitId)),
  ],
  ["campaignGroupId", (team) => team.campaignGroupId],
  ["rarityCap", (team) => team.rarityCap],
  ["survivalEventKey", (team) => team.survivalEventKey],
  ["notes", (team) => team.notes],
]

const campaignColumns: readonly Column<ExportCampaign>[] = [
  ["campaignId", (row) => row.campaignId],
  ["name", (row) => row.name],
  ["type", (row) => row.type],
  ["battlesCompleted", (row) => row.battlesCompleted],
  ["battlesTotal", (row) => row.battlesTotal],
  ["percent", (row) => row.percent],
  ["medals", (row) => row.medals],
  ["maxMedals", (row) => row.maxMedals],
  ["challengesCompleted", (row) => row.challengesCompleted],
  ["challengesTotal", (row) => row.challengesTotal],
]

function table<T>(
  columns: readonly Column<T>[],
  rows: readonly T[] | undefined
): { columns: CsvColumn[]; rows: CsvCell[][] } {
  return {
    columns: columns.map(([key]) => key),
    rows: (rows ?? []).map((row) => columns.map(([, cell]) => cell(row))),
  }
}

function tableData(document: ExportDocument, name: CsvTable) {
  switch (name) {
    case "units": {
      const collection = document.collection
      return table(
        unitColumns,
        collection && [
          ...collection.characters,
          ...collection.mows,
          ...collection.lockedUnits,
        ]
      )
    }
    case "upgrades":
      return table(upgradeColumns, document.inventory?.upgrades)
    case "equipment":
      return table(equipmentColumns, document.inventory?.equipment)
    case "resources":
      return table(resourceColumns, document.inventory?.resources)
    case "goals":
      return table(goalColumns, document.goals)
    case "projects":
      return table(projectColumns, document.projects)
    case "teams":
      return table(teamColumns, document.teams)
    case "campaigns": {
      const progress = document.campaignProgress
      return table(
        campaignColumns,
        progress && [...progress.campaigns, ...progress.eventCampaigns]
      )
    }
  }
}

/**
 * The document's sections as CSV files, one per table. `header` turns a column key (e.g.
 * "unitId") into its header text in the player's UI language.
 */
export function exportCsvFiles(
  document: ExportDocument,
  sections: readonly ExportSection[],
  header: (column: CsvColumn) => string
): { table: CsvTable; text: string }[] {
  return csvTablesFor(sections).map((name) => {
    const data = tableData(document, name)
    return { table: name, text: csvText(data.columns.map(header), data.rows) }
  })
}
