import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { ExportInputsState } from "../model/use-export-inputs"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { when?: string }) =>
      options?.when === undefined ? key : `${key} ${options.when}`,
    i18n: { language: "en" },
  }),
}))

const exportInputs = vi.fn<() => ExportInputsState>()
vi.mock("../model/use-export-inputs", () => ({
  useExportInputs: () => exportInputs(),
}))
vi.mock("../model/use-export-names", async () => {
  const { idNames } = await import("../model/export-names")
  return { useExportNames: () => idNames }
})
vi.mock("@/entities/account", () => ({
  useCurrentUser: () => ({
    state: { status: "success", user: { displayName: "Marneus Calgar" } },
  }),
}))
const captureEvent = vi.fn()
vi.mock("@/shared/analytics", () => ({
  useAnalyticsActions: () => ({ captureEvent }),
}))
const downloadBlob = vi.fn()
vi.mock("@/shared/lib", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/lib")>()),
  downloadBlob: (...args: unknown[]) => downloadBlob(...args),
}))

import { ExportDataDialog } from "./export-data-dialog"

const ready = {
  collection: "ready",
  inventory: "ready",
  goals: "ready",
  projects: "ready",
  teams: "ready",
  campaignProgress: "ready",
} as const

function state(overrides: Partial<ExportInputsState> = {}): ExportInputsState {
  return {
    rosterSynced: true,
    rosterSyncedAt: null,
    status: ready,
    retry: vi.fn(),
    counts: {
      characters: 2,
      mows: 1,
      lockedUnits: 0,
      upgrades: 0,
      equipment: 0,
      goals: 3,
      archivedGoals: 0,
      projects: 1,
      teams: 4,
      campaigns: 5,
    },
    inputs: {
      collection: {
        characters: null,
        mows: null,
        shards: null,
        catalogCharacters: new Map(),
        catalogMows: new Map(),
      },
      inventory: {
        upgrades: null,
        items: null,
        inventory: null,
        catalogUpgrades: new Map(),
        catalogEquipment: new Map(),
      },
      goals: [],
      projects: [],
      teams: [],
      campaigns: {
        definitions: [],
        battles: [],
        progress: null,
        eventProgress: null,
        eventOverrides: [],
        battleOverrides: null,
      },
    },
    catalog: {
      characters: new Map(),
      mows: new Map(),
      upgrades: new Map(),
      equipment: new Map(),
    },
    ...overrides,
  } as ExportInputsState
}

const checkbox = (section: string) =>
  screen.getByRole("checkbox", { name: `dataExport.sections.${section}` })

describe("ExportDataDialog", () => {
  beforeEach(() => {
    localStorage.clear()
    exportInputs.mockReturnValue(state())
    captureEvent.mockClear()
    downloadBlob.mockClear()
  })

  it("renders nothing while closed", () => {
    render(<ExportDataDialog onOpenChange={() => {}} open={false} />)
    expect(screen.queryByTestId("export-data-dialog")).toBeNull()
  })

  it("ticks every section the first time and shows the JSON hint", () => {
    render(<ExportDataDialog onOpenChange={() => {}} open />)

    for (const section of [
      "collection",
      "inventory",
      "goals",
      "projects",
      "teams",
      "campaignProgress",
    ]) {
      expect(checkbox(section)).toBeChecked()
    }
    expect(screen.getByTestId("export-hint")).toHaveTextContent(
      "dataExport.hint.json"
    )
    expect(screen.getByTestId("export-data-submit")).toBeEnabled()
  })

  it("disables roster sections without a synced roster and links Account settings", () => {
    const onConnectTacticus = vi.fn()
    exportInputs.mockReturnValue(state({ rosterSynced: false }))
    render(
      <ExportDataDialog
        onConnectTacticus={onConnectTacticus}
        onOpenChange={() => {}}
        open
      />
    )

    expect(checkbox("collection")).toBeDisabled()
    expect(checkbox("collection")).not.toBeChecked()
    expect(checkbox("goals")).toBeChecked()
    expect(screen.getByTestId("export-roster-missing")).toBeVisible()
    fireEvent.click(
      screen.getByRole("button", { name: "dataExport.connectTacticus" })
    )
    expect(onConnectTacticus).toHaveBeenCalled()
  })

  it("shows when the roster last synced", () => {
    exportInputs.mockReturnValue(
      state({
        rosterSyncedAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
      })
    )
    render(<ExportDataDialog onOpenChange={() => {}} open />)

    expect(screen.getByTestId("export-roster-synced")).toHaveTextContent(
      "dataExport.rosterSynced 3 hours ago"
    )
  })

  it("disables Export with nothing ticked", () => {
    render(
      <ExportDataDialog onOpenChange={() => {}} open initialSections={[]} />
    )
    expect(screen.getByTestId("export-data-submit")).toBeDisabled()
  })

  it("waits for a ticked section that is still loading", () => {
    exportInputs.mockReturnValue(
      state({ status: { ...ready, teams: "loading" } })
    )
    render(<ExportDataDialog onOpenChange={() => {}} open />)

    expect(screen.getByTestId("export-data-submit")).toBeDisabled()
    fireEvent.click(checkbox("teams"))
    expect(screen.getByTestId("export-data-submit")).toBeEnabled()
  })

  it("names a section that failed to load and retries it", () => {
    const retry = vi.fn()
    exportInputs.mockReturnValue(
      state({ status: { ...ready, teams: "error" }, retry })
    )
    render(<ExportDataDialog onOpenChange={() => {}} open />)

    expect(screen.getByRole("alert")).toHaveTextContent("dataExport.loadFailed")
    expect(screen.getByTestId("export-data-submit")).toBeDisabled()
    fireEvent.click(screen.getByRole("button", { name: "dataExport.retry" }))
    expect(retry).toHaveBeenCalledWith("teams")
    expect(downloadBlob).not.toHaveBeenCalled()
  })

  it("downloads the ticked sections as JSON, reports it and closes", async () => {
    const onOpenChange = vi.fn()
    render(<ExportDataDialog onOpenChange={onOpenChange} open />)
    fireEvent.click(checkbox("inventory"))

    fireEvent.click(screen.getByTestId("export-data-submit"))

    expect(downloadBlob).toHaveBeenCalledTimes(1)
    const [blob, fileName] = downloadBlob.mock.calls[0] as [Blob, string]
    expect(fileName).toMatch(
      /^tacticus-planner-marneus-calgar-\d{4}-\d{2}-\d{2}\.json$/
    )
    expect(blob.type).toBe("application/json")
    const document = JSON.parse(await blob.text()) as Record<string, unknown>
    expect(document.format).toBe("tacticus-planner-export")
    expect(document).toHaveProperty("collection")
    expect(document).not.toHaveProperty("inventory")
    expect(captureEvent).toHaveBeenCalledWith({
      type: "data_exported",
      sections: [
        "collection",
        "goals",
        "projects",
        "teams",
        "campaignProgress",
      ],
      format: "json",
      source: "accountMenu",
    })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("remembers the choice for the next time it opens from the menu", () => {
    const { unmount } = render(
      <ExportDataDialog onOpenChange={() => {}} open />
    )
    fireEvent.click(checkbox("teams"))
    fireEvent.click(screen.getByTestId("export-data-submit"))
    unmount()

    render(<ExportDataDialog onOpenChange={() => {}} open />)
    expect(checkbox("teams")).not.toBeChecked()
    expect(checkbox("goals")).toBeChecked()
  })

  it("starts from the given sections and remembers nothing for the Collection shortcut", () => {
    const { unmount } = render(
      <ExportDataDialog
        initialSections={["collection"]}
        onOpenChange={() => {}}
        open
        source="collection"
      />
    )
    expect(checkbox("collection")).toBeChecked()
    expect(checkbox("goals")).not.toBeChecked()
    fireEvent.click(screen.getByTestId("export-data-submit"))
    expect(captureEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        sections: ["collection"],
        source: "collection",
      })
    )
    unmount()

    render(<ExportDataDialog onOpenChange={() => {}} open />)
    expect(checkbox("goals")).toBeChecked()
  })

  it("shows a failure and stays open when the download throws", () => {
    const onOpenChange = vi.fn()
    downloadBlob.mockImplementationOnce(() => {
      throw new Error("blocked")
    })
    render(<ExportDataDialog onOpenChange={onOpenChange} open />)

    fireEvent.click(screen.getByTestId("export-data-submit"))

    expect(screen.getByRole("alert")).toHaveTextContent(
      "dataExport.exportFailed"
    )
    expect(onOpenChange).not.toHaveBeenCalled()
  })
})
