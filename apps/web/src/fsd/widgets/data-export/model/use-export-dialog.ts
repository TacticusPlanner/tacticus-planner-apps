import { useTranslation } from "react-i18next"
import { toast } from "@workspace/ui/lib/toast"

import { useCurrentUser } from "@/entities/account"
import { useAnalyticsActions } from "@/shared/analytics"
import { downloadBlob, reportError } from "@/shared/lib"

import { buildExportDocument, exportJson } from "./export-document"
import { exportFileName } from "./export-file"
import { effectiveSections, isSectionAvailable } from "./export-sections"
import type { ExportSection } from "./export-sections"
import { useExportChoices } from "./use-export-choices"
import { useExportInputs } from "./use-export-inputs"
import { useExportNames } from "./use-export-names"

export type ExportSource = "accountMenu" | "collection"

const appVersion = import.meta.env.VITE_APP_VERSION ?? null

/** Runs `action` and says whether it finished without throwing, reporting what it threw. The
 *  try/catch lives here, outside the hook, because the React Compiler skips a hook whose try block
 *  holds conditional values. */
function succeeds(action: () => void): boolean {
  try {
    action()
    return true
  } catch (error) {
    reportError(error, "data export")
    return false
  }
}

/**
 * The Export data dialog's state (spec: data-export): the choice, each section's availability and
 * read status, and the export action. The action runs only when every ticked section has loaded,
 * so a file is never partial; `onExported` tells the caller to close, and a failure shows a toast.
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

  const ticked = effectiveSections(choices.sections, data.rosterSynced)
  const loading = ticked.filter((section) => data.status[section] === "loading")
  const errors = ticked.filter((section) => data.status[section] === "error")
  const canExport =
    ticked.length > 0 && loading.length === 0 && errors.length === 0

  const exportData = () => {
    if (!canExport) return
    const now = new Date()
    const displayName =
      account.status === "success" ? account.user.displayName : null
    const saved = succeeds(() => {
      const document = buildExportDocument(ticked, data.inputs, names, {
        exportedAt: now,
        appVersion,
        rosterSyncedAt: data.rosterSyncedAt,
      })
      downloadBlob(
        new Blob([exportJson(document)], { type: "application/json" }),
        exportFileName({ displayName, date: now, extension: "json" })
      )
    })
    if (!saved) {
      toast.error(t("dataExport.exportFailed"))
      return
    }
    captureEvent({
      type: "data_exported",
      sections: ticked,
      // This version writes JSON only, whatever format is stored.
      format: "json",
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
    loading: loading.length > 0,
    errors,
    retry: () => {
      for (const section of errors) data.retry(section)
    },
    canExport,
    exportData,
  }
}
