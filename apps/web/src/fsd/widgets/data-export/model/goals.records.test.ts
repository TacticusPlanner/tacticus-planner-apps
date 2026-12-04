import { Rank, rankIndex } from "@workspace/game-domain"
import { describe, expect, it } from "vitest"

import type { GoalDetail } from "@/entities/goal"
import type { ProjectSummary } from "@/entities/project"
import type { Team } from "@/entities/team"

import { idNames } from "./export-names"
import type { ExportNames } from "./export-names"
import { buildGoals } from "./goals.records"
import { buildProjects } from "./projects.records"
import { buildTeams } from "./teams.records"

const names: ExportNames = {
  ...idNames,
  unit: (kind, unitId) => `${kind}:${unitId}`,
}

const emptyConfig = {
  rank: null,
  progression: null,
  ability: null,
  upgrade: null,
}

function goal(overrides: Record<string, unknown>): GoalDetail {
  return {
    goalId: "g1",
    entityType: "Character",
    entityId: "ultraTitus",
    goalType: "Rank",
    status: "Active",
    globalPriority: 1,
    config: emptyConfig,
    projectIds: [],
    notes: null,
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-02T00:00:00Z",
    ...overrides,
  } as unknown as GoalDetail
}

const project = (overrides: Record<string, unknown> = {}) =>
  ({
    projectId: "p1",
    name: "Raids",
    description: null,
    color: "#ff0000",
    status: "Active",
    isDefault: false,
    target: null,
    goalIds: ["g1", "g2"],
    createdAt: "2026-10-01T00:00:00Z",
    updatedAt: "2026-10-02T00:00:00Z",
    ...overrides,
  }) as unknown as ProjectSummary

describe("buildGoals", () => {
  it("writes a rank goal with applied upgrades and project names", () => {
    const [row] = buildGoals(
      [
        goal({
          projectIds: ["p1", "gone"],
          config: {
            ...emptyConfig,
            rank: {
              start: rankIndex(Rank.Diamond1),
              startPointFive: false,
              startAppliedUpgrades: 3,
              end: rankIndex(Rank.Diamond3),
              endPointFive: false,
              endAppliedUpgrades: 0,
            },
          },
        }),
      ],
      [project()],
      names
    )
    expect(row).toMatchObject({
      goalId: "g1",
      unitKind: "character",
      unitId: "ultraTitus",
      unitName: "character:ultraTitus",
      goalType: "Rank",
      priority: 1,
      from: "Diamond1 (3/6)",
      to: "Diamond3",
      projectIds: ["p1", "gone"],
      projectNames: ["Raids", "gone"],
    })
  })

  it("reads a point-five as at least 3 applied at any rank, as goal progress does", () => {
    const [row] = buildGoals(
      [
        goal({
          config: {
            ...emptyConfig,
            rank: {
              start: rankIndex(Rank.Gold1),
              startPointFive: true,
              startAppliedUpgrades: 0,
              end: rankIndex(Rank.Adamantine1),
              endPointFive: true,
              endAppliedUpgrades: 0,
            },
          },
        }),
      ],
      [],
      names
    )
    expect(row?.from).toBe("Gold1 (3/6)")
    expect(row?.to).toBe("Adamantine1 (3/6)")
  })

  it("writes ascension, ability and upgrade targets as text", () => {
    const rows = buildGoals(
      [
        goal({
          goalId: "asc",
          goalType: "Ascension",
          entityType: "Mow",
          entityId: "tauRazorshark",
          config: {
            ...emptyConfig,
            progression: {
              start: "Epic:RedOneStar",
              end: "Legendary:RedFourStars",
            },
          },
        }),
        goal({
          goalId: "abl",
          goalType: "Ability",
          config: {
            ...emptyConfig,
            ability: {
              activeStart: 10,
              passiveStart: 8,
              activeEnd: 40,
              passiveEnd: 35,
            },
          },
        }),
        goal({
          goalId: "upg",
          goalType: "Upgrade",
          config: {
            ...emptyConfig,
            upgrade: {
              targets: [
                { upgradeId: "upgA", quantity: 2 },
                { upgradeId: "upgB", quantity: 1 },
              ],
            },
          },
        }),
      ],
      [],
      names
    )
    expect(rows.map(({ from, to }) => [from, to])).toEqual([
      ["Epic:RedOneStar", "Legendary:RedFourStars"],
      ["10/8", "40/35"],
      ["", "upgA x2; upgB x1"],
    ])
    expect(rows[0]?.unitKind).toBe("mow")
  })

  it("keeps a goal listed twice once", () => {
    expect(buildGoals([goal({}), goal({})], [], names)).toHaveLength(1)
  })
})

describe("buildProjects", () => {
  it("adds the goal count and copies the event target", () => {
    expect(
      buildProjects([
        project({ target: { kind: "Lre", eventId: "lre1", extra: 1 } }),
      ])[0]
    ).toMatchObject({
      projectId: "p1",
      goalCount: 2,
      goalIds: ["g1", "g2"],
      target: { kind: "Lre", eventId: "lre1" },
    })
  })
})

const team = (id: string, position: number) =>
  ({
    id,
    name: `Team ${id}`,
    position,
    modes: ["GuildRaid"],
    characterIds: ["ultraTitus"],
    flexStartIndex: null,
    mowIds: ["tauRazorshark"],
    mowFlexStartIndex: null,
    incursionMowIds: [],
    campaignGroupId: null,
    rarityCap: null,
    survivalEventKey: null,
    notes: null,
  }) as unknown as Team

describe("buildTeams", () => {
  it("lists teams in saved order with 1-based positions and named units", () => {
    const rows = buildTeams([team("b", 7), team("a", 2)], names)
    expect(rows.map((row) => [row.teamId, row.position])).toEqual([
      ["a", 1],
      ["b", 2],
    ])
    expect(rows[0]?.characters).toEqual([
      { unitId: "ultraTitus", name: "character:ultraTitus" },
    ])
    expect(rows[0]?.mows).toEqual([
      { unitId: "tauRazorshark", name: "mow:tauRazorshark" },
    ])
  })
})
