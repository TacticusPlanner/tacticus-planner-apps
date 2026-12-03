import { useState } from "react"

import {
  storedPreference,
  usePersistedSelection,
  useStoredPreference,
} from "@/shared/lib"

import {
  defaultExportFormat,
  isExportFormat,
  parseStoredSections,
} from "./export-sections"
import type { ExportFormat, ExportSection } from "./export-sections"

const SECTIONS = storedPreference("dataExport", "sections")
const FORMAT = storedPreference("dataExport", "format")

/**
 * The dialog's ticked sections and format. Opened from the account menu it starts from the
 * choice remembered in this browser (spec: export choices are remembered per browser); opened with
 * `initialSections` (the Collection shortcut) it starts from those and remembers nothing.
 * `remember` stores the current choice; the dialog calls it after a successful export.
 */
export function useExportChoices(initialSections?: readonly ExportSection[]) {
  const [storedSections, setStoredSections] = useStoredPreference(
    SECTIONS,
    parseStoredSections
  )
  const [storedFormat, setStoredFormat] = usePersistedSelection(
    FORMAT,
    isExportFormat,
    defaultExportFormat
  )
  const [sections, setSections] = useState<ExportSection[]>(() =>
    initialSections ? [...initialSections] : storedSections
  )
  const [format, setFormat] = useState<ExportFormat>(storedFormat)

  const remember = () => {
    if (initialSections) return
    setStoredSections(sections)
    setStoredFormat(format)
  }

  return { sections, setSections, format, setFormat, remember }
}
