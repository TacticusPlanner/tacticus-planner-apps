import { unzipSync, strFromU8 } from "fflate"
import { beforeEach, describe, expect, it, vi } from "vitest"

const downloadBlob = vi.fn()
vi.mock("@/shared/lib", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/lib")>()),
  downloadBlob: (...args: unknown[]) => downloadBlob(...args),
}))

import type { ExportDocument } from "./export-document"
import { buildExportFile, saveExportFile } from "./export-download"

const document: ExportDocument = {
  format: "tacticus-planner-export",
  version: 1,
  exportedAt: "2026-12-04T10:00:00.000Z",
  appVersion: null,
  rosterSyncedAt: null,
  collection: { characters: [], mows: [], lockedUnits: [] },
  inventory: { upgrades: [], equipment: [], resources: [] },
  teams: [],
}

// TextDecoder drops a leading byte-order mark, so the file's first bytes are checked instead.
const UTF8_BOM = [0xef, 0xbb, 0xbf]

const common = {
  document,
  header: (column: string) => column,
  displayName: "Space Wolf",
  date: new Date(2026, 11, 4),
}

describe("buildExportFile", () => {
  it("writes JSON as one .json file", async () => {
    const file = await buildExportFile({
      ...common,
      sections: ["teams"],
      format: "json",
    })
    expect(file.fileName).toBe("tacticus-planner-space-wolf-2026-12-04.json")
    expect(file.blob.type).toBe("application/json")
  })

  it("writes one CSV table as a .csv named after the table", async () => {
    const file = await buildExportFile({
      ...common,
      sections: ["teams"],
      format: "csv",
    })
    expect(file.fileName).toBe(
      "tacticus-planner-space-wolf-2026-12-04-teams.csv"
    )
    expect(file.blob.type).toBe("text/csv;charset=utf-8")
    const bytes = new Uint8Array(await file.blob.arrayBuffer())
    expect([...bytes.slice(0, 3)]).toEqual(UTF8_BOM)
    expect(await file.blob.text()).toMatch(/^teamId,/)
  })

  it("zips Collection and Inventory as four .csv files", async () => {
    const file = await buildExportFile({
      ...common,
      sections: ["collection", "inventory"],
      format: "csv",
    })
    expect(file.fileName).toBe("tacticus-planner-space-wolf-2026-12-04.zip")
    const entries = unzipSync(new Uint8Array(await file.blob.arrayBuffer()))
    expect(Object.keys(entries)).toEqual([
      "units.csv",
      "upgrades.csv",
      "equipment.csv",
      "resources.csv",
    ])
    const units = entries["units.csv"] ?? new Uint8Array()
    expect([...units.slice(0, 3)]).toEqual(UTF8_BOM)
    expect(strFromU8(units)).toMatch(/^kind,unitId,/)
  })
})

describe("saveExportFile", () => {
  const file = {
    blob: new Blob(["{}"], { type: "application/json" }),
    fileName: "export.json",
  }

  beforeEach(() => {
    downloadBlob.mockClear()
  })

  it("downloads through a link in a browser tab", async () => {
    const share = vi.fn()
    await expect(
      saveExportFile(file, { share, canShare: () => true })
    ).resolves.toBe("saved")
    expect(share).not.toHaveBeenCalled()
    expect(downloadBlob).toHaveBeenCalledWith(file.blob, "export.json")
  })

  it("shares the file from the iOS home-screen app", async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    await expect(
      saveExportFile(file, { standalone: true, share, canShare: () => true })
    ).resolves.toBe("saved")
    const [data] = share.mock.calls[0] as [{ files: File[] }]
    expect(data.files[0]?.name).toBe("export.json")
    expect(downloadBlob).not.toHaveBeenCalled()
  })

  it("reports a closed share sheet as cancelled", async () => {
    const share = vi
      .fn()
      .mockRejectedValue(new DOMException("closed", "AbortError"))
    await expect(
      saveExportFile(file, { standalone: true, share, canShare: () => true })
    ).resolves.toBe("cancelled")
  })

  it("asks for another press when the share sheet needs a fresh gesture", async () => {
    const share = vi
      .fn()
      .mockRejectedValue(new DOMException("no gesture", "NotAllowedError"))
    await expect(
      saveExportFile(file, { standalone: true, share, canShare: () => true })
    ).resolves.toBe("needsTap")
    expect(downloadBlob).not.toHaveBeenCalled()
  })

  it("rethrows any other share failure", async () => {
    const error = new TypeError("bad data")
    const share = vi.fn().mockRejectedValue(error)
    await expect(
      saveExportFile(file, { standalone: true, share, canShare: () => true })
    ).rejects.toBe(error)
  })

  it("falls back to the link when the app cannot share files", async () => {
    await saveExportFile(file, {
      standalone: true,
      share: vi.fn(),
      canShare: () => false,
    })
    expect(downloadBlob).toHaveBeenCalled()
  })
})
