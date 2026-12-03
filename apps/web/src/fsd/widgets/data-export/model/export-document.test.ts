import { describe, expect, it } from "vitest"

import {
  buildExportDocument,
  exportFormatId,
  exportJson,
} from "./export-document"
import type { ExportInputs } from "./export-document"
import { idNames } from "./export-names"

const inputs: ExportInputs = {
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
}

const meta = {
  exportedAt: new Date("2026-12-03T10:00:00Z"),
  appVersion: "2.4.0",
  rosterSyncedAt: "2026-12-03T09:00:00Z",
}

describe("buildExportDocument", () => {
  it("holds the header and only the ticked sections", () => {
    const document = buildExportDocument(
      ["goals", "teams"],
      inputs,
      idNames,
      meta
    )
    expect(document).toEqual({
      format: exportFormatId,
      version: 1,
      exportedAt: "2026-12-03T10:00:00.000Z",
      appVersion: "2.4.0",
      rosterSyncedAt: "2026-12-03T09:00:00Z",
      goals: [],
      teams: [],
    })
  })

  it("holds every section when all are ticked", () => {
    const document = buildExportDocument(
      [
        "collection",
        "inventory",
        "goals",
        "projects",
        "teams",
        "campaignProgress",
      ],
      inputs,
      idNames,
      meta
    )
    expect(Object.keys(document)).toEqual(
      expect.arrayContaining([
        "collection",
        "inventory",
        "goals",
        "projects",
        "teams",
        "campaignProgress",
      ])
    )
  })
})

describe("exportJson", () => {
  it("is indented JSON ending with a newline that parses back", () => {
    const document = buildExportDocument(["projects"], inputs, idNames, meta)
    const text = exportJson(document)
    expect(text.endsWith("}\n")).toBe(true)
    expect(text).toContain('\n  "format": "tacticus-planner-export"')
    expect(JSON.parse(text)).toEqual(document)
  })
})
