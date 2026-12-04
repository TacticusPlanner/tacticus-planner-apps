import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { ExportInputsState } from "../model/use-export-inputs"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { when?: string; count?: number }) =>
      [key, options?.when, options?.count]
        .filter((part) => part !== undefined)
        .join(" "),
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
const reportError = vi.fn()
vi.mock("@/shared/lib", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/lib")>()),
  downloadBlob: (...args: unknown[]) => downloadBlob(...args),
  reportError: (...args: unknown[]) => reportError(...args),
}))
const toastError = vi.fn()
const toastInfo = vi.fn()
vi.mock("@workspace/ui/lib/toast", () => ({
  toast: {
    error: (...args: unknown[]) => toastError(...args),
    info: (...args: unknown[]) => toastInfo(...args),
  },
}))
/** Replaces how the file is saved when set; otherwise the real save (a download) runs. */
const save = vi.hoisted(() => ({
  override: null as null | (() => Promise<string>),
}))
vi.mock("../model/export-download", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../model/export-download")>()
  return {
    ...actual,
    saveExportFile: (...args: Parameters<typeof actual.saveExportFile>) =>
      save.override ? save.override() : actual.saveExportFile(...args),
  }
})

import { ExportDataDialog } from "./export-data-dialog"

/** The footer's Export button; while a section loads its name also holds the spinner's label. */
const exportButton = () =>
  screen.getByRole("button", { name: /dataExport\.export$/ })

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

const format = (value: string) =>
  screen.getByRole("radio", { name: `dataExport.formats.${value}` })

const checkbox = (section: string) =>
  screen.getByRole("checkbox", { name: `dataExport.sections.${section}` })

describe("ExportDataDialog", () => {
  beforeEach(() => {
    localStorage.clear()
    exportInputs.mockReturnValue(state())
    captureEvent.mockClear()
    downloadBlob.mockClear()
    reportError.mockClear()
    toastError.mockClear()
    toastInfo.mockClear()
    save.override = null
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
    expect(exportButton()).toBeEnabled()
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
    expect(exportButton()).toBeDisabled()
  })

  it("waits for a ticked section that is still loading", () => {
    exportInputs.mockReturnValue(
      state({ status: { ...ready, teams: "loading" } })
    )
    render(<ExportDataDialog onOpenChange={() => {}} open />)

    expect(exportButton()).toBeDisabled()
    fireEvent.click(checkbox("teams"))
    expect(exportButton()).toBeEnabled()
  })

  it("shows a skeleton line under a section that is still loading", () => {
    exportInputs.mockReturnValue(
      state({ status: { ...ready, teams: "loading" } })
    )
    render(<ExportDataDialog onOpenChange={() => {}} open />)

    expect(screen.getByTestId("export-section-teams-loading")).toBeVisible()
    expect(
      screen.queryByTestId("export-section-goals-loading")
    ).not.toBeInTheDocument()
  })

  it("shows the shared read failure for a section that failed to load and retries it", () => {
    const retry = vi.fn()
    exportInputs.mockReturnValue(
      state({ status: { ...ready, teams: "error" }, retry })
    )
    render(<ExportDataDialog onOpenChange={() => {}} open />)

    expect(screen.getByRole("alert")).toHaveTextContent("localData.readFailed")
    expect(exportButton()).toBeDisabled()
    fireEvent.click(screen.getByRole("button", { name: "localData.retry" }))
    expect(retry).toHaveBeenCalledWith("teams")
    expect(downloadBlob).not.toHaveBeenCalled()
  })

  it("downloads the ticked sections as JSON, reports it and closes", async () => {
    const onOpenChange = vi.fn()
    render(<ExportDataDialog onOpenChange={onOpenChange} open />)
    fireEvent.click(checkbox("inventory"))

    fireEvent.click(exportButton())

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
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

  it("remembers the choice for the next time it opens from the menu", async () => {
    const onOpenChange = vi.fn()
    const { unmount } = render(
      <ExportDataDialog onOpenChange={onOpenChange} open />
    )
    for (const section of [
      "collection",
      "goals",
      "projects",
      "teams",
      "campaignProgress",
    ]) {
      fireEvent.click(checkbox(section))
    }
    fireEvent.click(format("csv"))
    fireEvent.click(exportButton())
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    unmount()

    render(<ExportDataDialog onOpenChange={() => {}} open />)
    expect(checkbox("inventory")).toBeChecked()
    expect(checkbox("goals")).not.toBeChecked()
    expect(format("csv")).toBeChecked()
  })

  it("starts from the given sections and remembers nothing for the Collection shortcut", async () => {
    const onOpenChange = vi.fn()
    const { unmount } = render(
      <ExportDataDialog
        initialSections={["collection"]}
        onOpenChange={onOpenChange}
        open
        source="collection"
      />
    )
    expect(checkbox("collection")).toBeChecked()
    expect(checkbox("goals")).not.toBeChecked()
    fireEvent.click(exportButton())
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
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

  it("toasts and reports a failure and stays open when the download throws", async () => {
    const onOpenChange = vi.fn()
    const error = new Error("blocked")
    downloadBlob.mockImplementationOnce(() => {
      throw error
    })
    render(<ExportDataDialog onOpenChange={onOpenChange} open />)

    fireEvent.click(exportButton())

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith("dataExport.exportFailed")
    )
    expect(reportError).toHaveBeenCalledWith(error, "data export")
    expect(captureEvent).not.toHaveBeenCalled()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it("says which file a CSV export makes", () => {
    render(<ExportDataDialog onOpenChange={() => {}} open />)
    fireEvent.click(format("csv"))

    expect(screen.getByTestId("export-hint")).toHaveTextContent(
      "dataExport.hint.csvZip 8"
    )
    for (const section of [
      "inventory",
      "projects",
      "teams",
      "campaignProgress",
    ])
      fireEvent.click(checkbox(section))
    expect(screen.getByTestId("export-hint")).toHaveTextContent(
      "dataExport.hint.csvZip 2"
    )
    fireEvent.click(checkbox("collection"))
    expect(screen.getByTestId("export-hint")).toHaveTextContent(
      "dataExport.hint.csvOne"
    )
  })

  it("downloads one ticked table as a .csv file", async () => {
    const onOpenChange = vi.fn()
    render(
      <ExportDataDialog
        initialSections={["teams"]}
        onOpenChange={onOpenChange}
        open
      />
    )
    fireEvent.click(format("csv"))
    fireEvent.click(exportButton())

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    const [blob, fileName] = downloadBlob.mock.calls[0] as [Blob, string]
    expect(fileName).toMatch(/-teams\.csv$/)
    expect(blob.type).toBe("text/csv;charset=utf-8")
    expect(captureEvent).toHaveBeenCalledWith(
      expect.objectContaining({ format: "csv", sections: ["teams"] })
    )
  })

  it("closes on Cancel without exporting", () => {
    const onOpenChange = vi.fn()
    render(<ExportDataDialog onOpenChange={onOpenChange} open />)

    fireEvent.click(screen.getByRole("button", { name: "dataExport.cancel" }))

    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(downloadBlob).not.toHaveBeenCalled()
  })

  it("shows no file hint with nothing ticked", () => {
    render(
      <ExportDataDialog initialSections={[]} onOpenChange={() => {}} open />
    )
    fireEvent.click(format("csv"))
    expect(screen.queryByTestId("export-hint")).not.toBeInTheDocument()
  })

  it("stays open while the file is being saved", () => {
    const onOpenChange = vi.fn()
    save.override = () => new Promise<string>(() => {})
    render(<ExportDataDialog onOpenChange={onOpenChange} open />)

    fireEvent.click(exportButton())

    expect(
      screen.getByRole("button", { name: "dataExport.cancel" })
    ).toBeDisabled()
    expect(exportButton()).toBeDisabled()
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" })
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it("asks for another press when the share sheet needs a fresh tap", async () => {
    const onOpenChange = vi.fn()
    save.override = () => Promise.resolve("needsTap")
    render(<ExportDataDialog onOpenChange={onOpenChange} open />)

    fireEvent.click(exportButton())

    await waitFor(() =>
      expect(toastInfo).toHaveBeenCalledWith("dataExport.tapAgain")
    )
    expect(toastError).not.toHaveBeenCalled()
    expect(captureEvent).not.toHaveBeenCalled()
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(exportButton()).toBeEnabled()
  })
})
