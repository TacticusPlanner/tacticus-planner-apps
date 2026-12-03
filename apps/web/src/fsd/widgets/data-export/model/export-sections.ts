/** The parts of the player's data an export can hold, in the order the dialog lists them. */
export const exportSections = [
  "collection",
  "inventory",
  "goals",
  "projects",
  "teams",
  "campaignProgress",
] as const

export type ExportSection = (typeof exportSections)[number]

export const exportFormats = ["json", "csv"] as const

export type ExportFormat = (typeof exportFormats)[number]

export const defaultExportFormat: ExportFormat = "json"

/** Sections read from the synced Tacticus roster; without one they cannot be exported. */
const rosterSections: ReadonlySet<ExportSection> = new Set([
  "collection",
  "inventory",
  "campaignProgress",
])

export function isExportSection(value: unknown): value is ExportSection {
  return (exportSections as readonly unknown[]).includes(value)
}

export function isExportFormat(value: unknown): value is ExportFormat {
  return (exportFormats as readonly unknown[]).includes(value)
}

export function needsRoster(section: ExportSection): boolean {
  return rosterSections.has(section)
}

/** Whether a section can be ticked: a roster section only once the roster has synced. */
export function isSectionAvailable(
  section: ExportSection,
  rosterSynced: boolean
): boolean {
  return rosterSynced || !needsRoster(section)
}

/** The ticked sections that can be exported now, in dialog order. */
export function effectiveSections(
  selected: readonly ExportSection[],
  rosterSynced: boolean
): ExportSection[] {
  return exportSections.filter(
    (section) =>
      selected.includes(section) && isSectionAvailable(section, rosterSynced)
  )
}

/** A stored section list, validated: known keys only, without repeats, in dialog order. Anything
 *  that is not an array (nothing stored, a damaged value) falls back to every section. */
export function parseStoredSections(stored: unknown): ExportSection[] {
  if (!Array.isArray(stored)) return [...exportSections]
  return exportSections.filter((section) => stored.includes(section))
}

/** Ticks or unticks one section, keeping dialog order. */
export function toggleSection(
  selected: readonly ExportSection[],
  section: ExportSection,
  checked: boolean
): ExportSection[] {
  return exportSections.filter((candidate) =>
    candidate === section ? checked : selected.includes(candidate)
  )
}
