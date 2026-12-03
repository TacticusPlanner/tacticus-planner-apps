/** The player's name as a file-name part: lowercase letters and digits joined by hyphens, or
 *  "player" when nothing is left (a name in another script, or none). */
export function fileNameSlug(displayName: string | null | undefined): string {
  const slug = (displayName ?? "")
    .normalize("NFKD")
    .replaceAll(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "")
  return slug || "player"
}

const pad = (value: number) => String(value).padStart(2, "0")

/** The local calendar date as yyyy-mm-dd. */
export function localDateStamp(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** `tacticus-planner-<name>-<yyyy-mm-dd>[-<table>].<extension>`. */
export function exportFileName(options: {
  displayName: string | null | undefined
  date: Date
  extension: "json" | "csv" | "zip"
  /** The one CSV table a single-table export holds. */
  table?: string
}): string {
  const base = `tacticus-planner-${fileNameSlug(options.displayName)}-${localDateStamp(options.date)}`
  return options.table
    ? `${base}-${options.table}.${options.extension}`
    : `${base}.${options.extension}`
}
