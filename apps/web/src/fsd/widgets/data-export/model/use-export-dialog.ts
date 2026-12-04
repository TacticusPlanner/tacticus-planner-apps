import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "@workspace/ui/lib/toast"

import { useCurrentUser } from "@/entities/account"
import { useAnalyticsActions } from "@/shared/analytics"
import { reportError } from "@/shared/lib"

import { csvTablesFor } from "./export-csv"
import { buildExportDocument } from "./export-document"
import { buildExportFile, preloadZip, saveExportFile } from "./export-download"
import { effectiveSections, isSectionAvailable } from "./export-sections"
import type { ExportSection } from "./export-sections"
import { useExportChoices } from "./use-export-choices"
import { useExportInputs } from "./use-export-inputs"
import { useExportNames } from "./use-export-names"

export type ExportSource = "accountMenu" | "collection"

const appVersion = import.meta.env.VITE_APP_VERSION ?? null

/** Runs `action` and resolves its result, or "failed" (reporting what it threw) when it throws.
 *  The try/catch lives here, outside the hook, because the React Compiler skips a hook whose try
 *  block holds conditional values. */
async function attempt<T>(action: () => Promise<T>): Promise<T | "failed"> {
  try {
    return await action()
  } catch (error) {
    reportError(error, "data export")
    return "failed"
  }
}

/**
 * The Export data dialog's state (spec: data-export): the choice, each section's availability and
 * read status, and the export action. The action runs only when every ticked section has loaded,
 * so a file is never partial; `onExported` tells the caller to close, and a failure shows a toast.
 * While a file is being built and saved, `exporting` holds the dialog open.
 */
export function useExportDialog(options: {
  initialSections?: readonly ExportSection[]
  source: ExportSource
  onExported: () => void
}) {
  const choices = useExportChoices(options.initialSections)
  const data = useExportInputs()
  const names = useExportNames(data.catalog)
  const { state: account } = useCurrentUser()
  const { captureEvent } = useAnalyticsActions()
  const { t } = useTranslation()
  const [exporting, setExporting] = useState(false)

  // The zip library loads before Export is pressed, so the share sheet on the iOS home-screen app
  // opens while the press still counts as the player's gesture.
  useEffect(() => {
    if (choices.format === "csv") preloadZip()
  }, [choices.format])

  const ticked = effectiveSections(choices.sections, data.rosterSynced)
  const loading = ticked.filter((section) => data.status[section] === "loading")
  const errors = ticked.filter((section) => data.status[section] === "error")
  const canExport =
    ticked.length > 0 &&
    loading.length === 0 &&
    errors.length === 0 &&
    !exporting
  const csvTableCount = csvTablesFor(ticked).length

  const exportData = async () => {
    if (!canExport) return
    setExporting(true)
    const now = new Date()
    const displayName =
      account.status === "success" ? account.user.displayName : null
    const result = await attempt(async () => {
      const document = buildExportDocument(ticked, data.inputs, names, {
        exportedAt: now,
        appVersion,
        rosterSyncedAt: data.rosterSyncedAt,
      })
      const file = await buildExportFile({
        document,
        sections: ticked,
        format: choices.format,
        header: (column) => t(`dataExport.columns.${column}`),
        displayName,
        date: now,
      })
      return saveExportFile(file)
    })
    setExporting(false)
    if (result === "failed") {
      toast.error(t("dataExport.exportFailed"))
      return
    }
    // The share sheet needs a fresh tap: the dialog stays open and says so.
    if (result === "needsTap") {
      toast.info(t("dataExport.tapAgain"))
      return
    }
    // A closed share sheet saved nothing: the dialog stays open without an error.
    if (result !== "saved") return
    captureEvent({
      type: "data_exported",
      sections: ticked,
      format: choices.format,
      source: options.source,
    })
    choices.remember()
    options.onExported()
  }

  return {
    sections: choices.sections,
    setSections: choices.setSections,
    format: choices.format,
    setFormat: choices.setFormat,
    isAvailable: (section: ExportSection) =>
      isSectionAvailable(section, data.rosterSynced),
    rosterSynced: data.rosterSynced,
    rosterSyncedAt: data.rosterSyncedAt,
    counts: data.counts,
    status: data.status,
    ticked,
    loading: loading.length > 0 || exporting,
    /** A file is being built and saved; the dialog cannot be dismissed until it settles. */
    exporting,
    /** How many CSV files the ticked sections make: one `.csv`, or a `.zip` of several. */
    csvTableCount,
    errors,
    retry: () => {
      for (const section of errors) data.retry(section)
    },
    canExport,
    exportData,
  }
}
