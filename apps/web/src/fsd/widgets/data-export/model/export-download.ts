import { downloadBlob } from "@/shared/lib"

import { exportCsvFiles } from "./export-csv"
import type { CsvColumn } from "./export-csv"
import { exportJson } from "./export-document"
import type { ExportDocument } from "./export-document"
import { exportFileName } from "./export-file"
import type { ExportFormat, ExportSection } from "./export-sections"

export type ExportFile = { blob: Blob; fileName: string }

/** Starts loading the zip library ahead of an export, so pressing Export does no network work. A
 *  failed preload is left for the export itself to report. */
export function preloadZip(): void {
  import("fflate").catch(() => {})
}

/**
 * The file an export downloads: the JSON document, one `.csv` when the sections make one table,
 * or a `.zip` of `<table>.csv` files when they make several. The zip library loads only then.
 */
export async function buildExportFile(options: {
  document: ExportDocument
  sections: readonly ExportSection[]
  format: ExportFormat
  /** Column key to header text, in the player's UI language. */
  header: (column: CsvColumn) => string
  displayName: string | null
  date: Date
}): Promise<ExportFile> {
  const { document, displayName, date } = options
  if (options.format === "json") {
    return {
      blob: new Blob([exportJson(document)], { type: "application/json" }),
      fileName: exportFileName({ displayName, date, extension: "json" }),
    }
  }
  const files = exportCsvFiles(document, options.sections, options.header)
  const [only] = files
  if (files.length === 1 && only) {
    return {
      blob: new Blob([only.text], { type: "text/csv;charset=utf-8" }),
      fileName: exportFileName({
        displayName,
        date,
        extension: "csv",
        table: only.table,
      }),
    }
  }
  const { strToU8, zipSync } = await import("fflate")
  const zipped = zipSync(
    Object.fromEntries(
      files.map(({ table, text }) => [`${table}.csv`, strToU8(text)])
    )
  )
  return {
    blob: new Blob([new Uint8Array(zipped)], { type: "application/zip" }),
    fileName: exportFileName({ displayName, date, extension: "zip" }),
  }
}

type ShareNavigator = {
  canShare?: Navigator["canShare"]
  share?: Navigator["share"]
  /** Safari on iOS only: true when the app was opened from the home screen. */
  standalone?: boolean
}

const isDomError = (error: unknown, name: string) =>
  error instanceof DOMException && error.name === name

/**
 * Saves the file. The app opened from the iOS home screen cannot follow a download link, so there
 * it goes through the share sheet (which offers Save to Files) when the browser can share files.
 * Resolves "cancelled" when the player closes the share sheet without saving, and "needsTap" when
 * the browser refused to open it because the press no longer counts as the player's gesture (a
 * second press opens it).
 */
export async function saveExportFile(
  file: ExportFile,
  navigatorLike: ShareNavigator = navigator
): Promise<"saved" | "cancelled" | "needsTap"> {
  if (navigatorLike.standalone === true && navigatorLike.share) {
    const shared = new File([file.blob], file.fileName, {
      type: file.blob.type,
    })
    if (navigatorLike.canShare?.({ files: [shared] }) === true) {
      try {
        await navigatorLike.share({ files: [shared] })
        return "saved"
      } catch (error) {
        if (isDomError(error, "AbortError")) return "cancelled"
        if (isDomError(error, "NotAllowedError")) return "needsTap"
        throw error
      }
    }
  }
  downloadBlob(file.blob, file.fileName)
  return "saved"
}
