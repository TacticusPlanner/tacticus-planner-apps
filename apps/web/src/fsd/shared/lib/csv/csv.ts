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

/** The header row, then the rows, each ending in CRLF: CSV for the clipboard, with no byte-order mark. */
export function csvLines(
  header: readonly string[],
  rows: readonly (readonly CsvCell[])[]
): string {
  return [header, ...rows]
    .map((cells) => `${cells.map(csvCell).join(",")}\r\n`)
    .join("")
}

const BOM = "﻿"

/** A whole CSV file: byte-order mark (so spreadsheets read it as UTF-8), then `csvLines`. */
export function csvText(
  header: readonly string[],
  rows: readonly (readonly CsvCell[])[]
): string {
  return `${BOM}${csvLines(header, rows)}`
}
