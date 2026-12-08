import { useMemo } from "react"

import { combineReadStates } from "@/shared/lib"
import type { ReadState } from "@/shared/lib"
import { useCatalogDataset } from "@/shared/local-data"

import { buildCampaignLibrary } from "./campaign-library"
import type { CampaignLibraryEntry } from "./campaign-library"

/** Every campaign with its battles (see `buildCampaignLibrary`), from the two campaign datasets. */
export function useCampaignLibrary(): ReadState<CampaignLibraryEntry[]> {
  const definitionsRead = useCatalogDataset("campaign-definitions")
  const battlesRead = useCatalogDataset("campaign-battles")
  const definitions =
    definitionsRead.status === "ready" ? definitionsRead.data : undefined
  const battles = battlesRead.status === "ready" ? battlesRead.data : undefined
  // Keyed on each read's data (referentially stable while unchanged), not on the combined state.
  const entries = useMemo(
    () =>
      definitions && battles
        ? buildCampaignLibrary(definitions, battles)
        : undefined,
    [definitions, battles]
  )
  const read = combineReadStates(definitionsRead, battlesRead)
  if (read.status !== "ready") return read
  return entries
    ? { status: "ready", data: entries, retry: read.retry }
    : { status: "loading", retry: read.retry }
}
