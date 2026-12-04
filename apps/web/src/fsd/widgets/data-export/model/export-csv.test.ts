import { describe, expect, it } from "vitest"

import { csvCell, csvTablesFor, csvText, exportCsvFiles } from "./export-csv"
import type { ExportDocument } from "./export-document"
import type { ExportTeam } from "./teams.records"

/** Splits CSV text into records the RFC 4180 way: quoted cells may hold commas and line breaks. */
function parseCsv(text: string): string[][] {
  const records: string[][] = []
  let record: string[] = []
  let cell = ""
  let quoted = false
  for (let index = 0; index < text.length; index++) {
    const char = text[index]
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"'
        index++
      } else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"') quoted = true
    else if (char === ",") {
      record.push(cell)
      cell = ""
    } else if (char === "\r" && text[index + 1] === "\n") {
      record.push(cell)
      records.push(record)
      record = []
      cell = ""
      index++
    } else cell += char
  }
  return records
}

const team: ExportTeam = {
  teamId: "t1",
  name: "Guild raid",
  position: 1,
  modes: ["guildRaid", "tournamentArena"],
  characters: [
    { unitId: "ultraTitus", name: "Titus" },
    { unitId: "ultraCalgar", name: "Calgar" },
  ],
  flexStartIndex: null,
  mows: [],
  mowFlexStartIndex: null,
  incursionMows: [],
  campaignGroupId: null,
  rarityCap: null,
  survivalEventKey: null,
  notes: null,
}

const base: ExportDocument = {
  format: "tacticus-planner-export",
  version: 1,
  exportedAt: "2026-12-04T10:00:00.000Z",
  appVersion: null,
  rosterSyncedAt: null,
}

describe("csvCell", () => {
  it("quotes a cell holding a comma, a quote or a line break, doubling the quote", () => {
    expect(csvCell('Wait, "then"\nattack')).toBe('"Wait, ""then""\nattack"')
    expect(csvCell("plain")).toBe("plain")
  })

  it("guards text a spreadsheet would run as a formula", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(csvCell("+1")).toBe("'+1")
    expect(csvCell("-boss")).toBe("'-boss")
    expect(csvCell("@raid")).toBe("'@raid")
    expect(csvCell("\tTab")).toBe("'\tTab")
  })

  it("writes numbers, booleans and empty values unchanged", () => {
    expect(csvCell(-3)).toBe("-3")
    expect(csvCell(0)).toBe("0")
    expect(csvCell(true)).toBe("true")
    expect(csvCell(null)).toBe("")
  })
})

describe("csvText", () => {
  it("starts with a byte-order mark and ends every row with CRLF", () => {
    expect(csvText(["a", "b"], [[1, "x"]])).toBe("\uFEFFa,b\r\n1,x\r\n")
  })
})

describe("csvTablesFor", () => {
  it("lists one table per section and three for Inventory, in zip order", () => {
    expect(csvTablesFor(["goals", "collection"])).toEqual(["units", "goals"])
    expect(csvTablesFor(["inventory"])).toEqual([
      "upgrades",
      "equipment",
      "resources",
    ])
    expect(csvTablesFor(["campaignProgress"])).toEqual(["campaigns"])
  })
})

const header = (column: string) => `[${column}]`

describe("exportCsvFiles", () => {
  it("keeps a note with a comma, a quote and a line break as one record", () => {
    const [file] = exportCsvFiles(
      { ...base, teams: [{ ...team, notes: 'Use "Titus",\nthen Calgar' }] },
      ["teams"],
      header
    )
    const records = parseCsv(file?.text.slice(1) ?? "")
    expect(records).toHaveLength(2)
    const notes = records[0]?.indexOf("[notes]") ?? -1
    expect(records[1]?.[notes]).toBe('Use "Titus",\nthen Calgar')
  })

  it("joins list values with '; ' and translates the header", () => {
    const [file] = exportCsvFiles({ ...base, teams: [team] }, ["teams"], header)
    const [head, row] = parseCsv(file?.text.slice(1) ?? "")
    expect(head?.slice(0, 4)).toEqual([
      "[teamId]",
      "[position]",
      "[name]",
      "[modes]",
    ])
    expect(row?.[head?.indexOf("[modes]") ?? -1]).toBe(
      "guildRaid; tournamentArena"
    )
    expect(row?.[head?.indexOf("[characterIds]") ?? -1]).toBe(
      "ultraTitus; ultraCalgar"
    )
  })

  it("writes a formula-like team name as text", () => {
    const [file] = exportCsvFiles(
      { ...base, teams: [{ ...team, name: '=HYPERLINK("x")' }] },
      ["teams"],
      header
    )
    expect(file?.text).toContain(`,"'=HYPERLINK(""x"")",`)
  })

  it("puts owned and locked units in one units table and campaign tiers in one campaigns table", () => {
    const unit = {
      kind: "character" as const,
      unitId: "ultraTitus",
      name: "Titus",
      factionId: null,
      factionName: null,
      alliance: null,
      owned: true,
      rarity: null,
      stars: null,
      starsLevel: null,
      rank: null,
      level: null,
      xp: null,
      shards: 0,
      mythicShards: 0,
      abilities: [],
      upgradesApplied: null,
      equipment: [],
    }
    const campaign = {
      campaignId: "campaign1",
      name: "Indomitus",
      type: "Standard" as const,
      battlesCompleted: 50,
      battlesTotal: 75,
      percent: 67,
      medals: null,
      maxMedals: null,
      challengesCompleted: null,
      challengesTotal: null,
    }
    const files = exportCsvFiles(
      {
        ...base,
        collection: {
          characters: [unit],
          mows: [],
          lockedUnits: [{ ...unit, unitId: "ultraCalgar", owned: false }],
        },
        campaignProgress: {
          campaigns: [campaign],
          eventCampaigns: [{ ...campaign, type: "EventStandard" }],
        },
      },
      ["collection", "campaignProgress"],
      header
    )
    expect(files.map(({ table }) => table)).toEqual(["units", "campaigns"])
    expect(parseCsv(files[0]?.text ?? "")).toHaveLength(3)
    expect(parseCsv(files[1]?.text ?? "")).toHaveLength(3)
  })
  it("writes the inventory, goal and project tables one row per record", () => {
    const files = exportCsvFiles(
      {
        ...base,
        inventory: {
          upgrades: [
            {
              upgradeId: "upgA",
              name: "Plasma coil",
              rarity: "Rare",
              amount: 4,
            },
          ],
          equipment: [
            {
              equipmentId: "I_Crit_L001",
              name: "Power sword",
              slot: "I_Crit",
              rarity: "Legendary",
              level: 3,
              amount: 1,
            },
          ],
          resources: [
            {
              resource: "orb",
              id: null,
              alliance: "Imperial",
              rarity: "Legendary",
              amount: 12,
            },
          ],
        },
        goals: [
          {
            goalId: "g1",
            unitKind: "character",
            unitId: "ultraTitus",
            unitName: "Titus",
            goalType: "Rank",
            status: "Active",
            priority: 1,
            from: "Diamond1 (3/6)",
            to: "Diamond3",
            target: {
              rank: null,
              progression: null,
              ability: null,
              upgrade: null,
            },
            projectIds: ["p1"],
            projectNames: ["Raids"],
            notes: null,
            createdAt: "2026-10-01T00:00:00Z",
            updatedAt: "2026-10-02T00:00:00Z",
          },
        ],
        projects: [
          {
            projectId: "p1",
            name: "Raids",
            description: null,
            color: "#ff0000",
            status: "Active",
            isDefault: false,
            target: { kind: "Lre", eventId: "lre1" },
            goalCount: 1,
            goalIds: ["g1"],
            createdAt: "2026-10-01T00:00:00Z",
            updatedAt: "2026-10-02T00:00:00Z",
          },
        ],
      },
      ["inventory", "goals", "projects"],
      header
    )
    const rows = Object.fromEntries(
      files.map(({ table, text }) => [table, parseCsv(text.slice(1))])
    )
    expect(Object.keys(rows)).toEqual([
      "upgrades",
      "equipment",
      "resources",
      "goals",
      "projects",
    ])
    expect(rows.upgrades?.[1]).toEqual(["upgA", "Plasma coil", "Rare", "4"])
    expect(rows.equipment?.[1]).toEqual([
      "I_Crit_L001",
      "Power sword",
      "I_Crit",
      "Legendary",
      "3",
      "1",
    ])
    expect(rows.resources?.[1]).toEqual([
      "orb",
      "",
      "Imperial",
      "Legendary",
      "12",
    ])
    expect(rows.goals?.[1]?.slice(0, 10)).toEqual([
      "g1",
      "character",
      "ultraTitus",
      "Titus",
      "Rank",
      "Active",
      "1",
      "Diamond1 (3/6)",
      "Diamond3",
      "Raids",
    ])
    expect(rows.projects?.[1]?.slice(5, 9)).toEqual([
      "false",
      "Lre",
      "lre1",
      "1",
    ])
  })
})
