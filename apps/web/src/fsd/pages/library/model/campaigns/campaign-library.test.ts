import { describe, expect, it } from "vitest"
import type {
  CampaignBattleStorageModel,
  CampaignDefinitionStorageModel,
} from "@workspace/game-catalog"

import {
  battleDrop,
  battleSections,
  battleNode,
  battleNodeKind,
  buildCampaignLibrary,
  campaignEnergy,
  campaignPath,
  listCampaigns,
  visibleEnemies,
} from "./campaign-library"

const definition = (
  groupId: string,
  types: string[],
  releaseType = "standard"
) =>
  ({
    groupId,
    faction: "Ultramarines",
    releaseType,
    coreCharacters: [],
    types,
    battleIds: [],
    requiredCampaignGroupId: null,
  }) as unknown as CampaignDefinitionStorageModel

const battle = (
  id: string,
  campaignGroupId: string,
  type: string,
  battleIndex: number,
  overrides: Partial<CampaignBattleStorageModel> = {}
) =>
  ({
    id,
    campaignGroupId,
    type,
    challenge: false,
    energyCost: 6,
    nodeNumber: battleIndex + 1,
    battleIndex,
    slots: 5,
    dailyAttempts: 10,
    rewards: { guaranteed: [], potential: [], medals: [], milestones: [] },
    enemyPower: 100,
    alliesAlliance: "Imperial",
    alliesFactions: ["Ultramarines"],
    enemiesAlliances: ["Xenos"],
    enemiesFactions: ["Tyranids"],
    enemiesTotal: 3,
    enemiesTypes: [],
    detailedEnemyTypes: [],
    lightningVictoryTurns: null,
    ...overrides,
  }) as unknown as CampaignBattleStorageModel

describe("buildCampaignLibrary", () => {
  it("lists storyline tiers by storyline, then each event's Standard and Extremis", () => {
    const entries = buildCampaignLibrary(
      [
        definition("eventCampaign4", ["Standard", "Extremis"], "event"),
        definition("mirror1", ["Mirror"]),
        definition("campaign2", ["Standard"]),
        definition("elite1", ["Elite"]),
        definition("campaign1", ["Standard"]),
      ],
      [
        battle("DGE01", "eventCampaign4", "Extremis", 0),
        battle("DGS01", "eventCampaign4", "Standard", 0),
        battle("IM01", "mirror1", "Mirror", 0),
        battle("FoC01", "campaign2", "Standard", 0),
        battle("IE01", "elite1", "Elite", 0),
        battle("I01", "campaign1", "Standard", 0),
      ]
    )
    expect(entries.map((entry) => entry.slug)).toEqual([
      "campaign1",
      "elite1",
      "mirror1",
      "campaign2",
      "eventCampaign4-standard",
      "eventCampaign4-extremis",
    ])
    expect(entries.map((entry) => entry.section)).toEqual([
      "campaigns",
      "campaigns",
      "campaigns",
      "campaigns",
      "events",
      "events",
    ])
  })

  it("orders a campaign's battles as played, challenge battles after their node", () => {
    const [entry] = buildCampaignLibrary(
      [definition("eventCampaign1", ["Standard"], "event")],
      [
        battle("AMS04", "eventCampaign1", "Standard", 4, { nodeNumber: 4 }),
        battle("AMSC3B", "eventCampaign1", "Standard", 3, {
          nodeNumber: 3,
          challenge: true,
        }),
        battle("AMS03", "eventCampaign1", "Standard", 2, { nodeNumber: 3 }),
      ]
    )
    expect(entry?.battles.map((item) => item.id)).toEqual([
      "AMS03",
      "AMSC3B",
      "AMS04",
    ])
    expect(entry?.battles.map(battleNode)).toEqual(["3", "3B", "4"])
    expect(entry?.alliesFactions).toEqual(["Ultramarines"])
  })

  it("leaves out a group the catalog can't name or a tier with no battles", () => {
    const entries = buildCampaignLibrary(
      [
        definition("mystery9", ["Standard"]),
        definition("campaign3", ["Standard"]),
      ],
      [battle("X01", "mystery9", "Standard", 0)]
    )
    expect(entries).toEqual([])
  })
})

describe("battleDrop", () => {
  it("is the item a battle can drop, with its chance", () => {
    expect(
      battleDrop(
        battle("I15", "campaign1", "Standard", 14, {
          rewards: {
            guaranteed: [{ id: "gold", min: 40, max: 66 }],
            potential: [
              {
                id: "upgHpC013",
                chanceId: null,
                rewardKind: "upgradeCommon",
                numerator: 12,
                denominator: 13,
                effectiveRate: 0.928,
              },
            ],
            medals: [],
            milestones: [],
          },
        })
      )
    ).toEqual({ id: "upgHpC013", chance: 0.928 })
  })

  it("shows an Elite battle's guaranteed item with the chance of one more", () => {
    expect(
      battleDrop(
        battle("FoCE01", "elite2", "Elite", 0, {
          rewards: {
            guaranteed: [
              { id: "gold", min: 60, max: 99 },
              { id: "upgDmgU003", min: 1, max: 1 },
            ],
            potential: [
              {
                id: "upgDmgU003",
                chanceId: null,
                rewardKind: "upgradeUncommon",
                numerator: 1,
                denominator: 3,
                effectiveRate: 0.333,
              },
            ],
            medals: [],
            milestones: [],
          },
        })
      )
    ).toEqual({
      id: "upgDmgU003",
      amount: { min: 1, max: 1 },
      chance: 0.333,
    })
  })

  it("falls back to a guaranteed reward that isn't gold, with its amount", () => {
    expect(
      battleDrop(
        battle("I01", "campaign1", "Standard", 0, {
          rewards: {
            guaranteed: [
              { id: "gold", min: 40, max: 66 },
              { id: "shards_ultraInceptorSgt", min: 15, max: 15 },
            ],
            potential: [],
            medals: [],
            milestones: [],
          },
        })
      )
    ).toEqual({ id: "shards_ultraInceptorSgt", amount: { min: 15, max: 15 } })
  })

  it("is undefined for a battle that gives only gold", () => {
    expect(battleDrop(battle("X", "campaign1", "Standard", 0))).toBeUndefined()
  })
})

describe("campaignPath", () => {
  it("links a campaign, and a battle in it", () => {
    expect(campaignPath("eliteMirror2")).toBe("/library/campaigns/eliteMirror2")
    expect(campaignPath("eventCampaign4-extremis", "DGE01")).toBe(
      "/library/campaigns/eventCampaign4-extremis?battle=DGE01"
    )
  })
})

describe("listCampaigns", () => {
  it("lists every named campaign tier, battles or not, in the Library's order", () => {
    const listings = listCampaigns([
      definition("eventCampaign6", ["Standard", "Extremis"], "event"),
      definition("unknownGroup", ["Standard"]),
      definition("elite1", ["Elite"]),
    ])
    expect(
      listings.map(({ slug, section, icon }) => ({
        slug,
        section,
        hasIcon: icon !== undefined,
      }))
    ).toEqual([
      { slug: "elite1", section: "campaigns", hasIcon: true },
      { slug: "eventCampaign6-standard", section: "events", hasIcon: true },
      { slug: "eventCampaign6-extremis", section: "events", hasIcon: true },
    ])
  })
})

describe("visibleEnemies", () => {
  it("shows every enemy type up to one over the limit", () => {
    expect(visibleEnemies(["a", "b", "c", "d"])).toEqual({
      shown: ["a", "b", "c", "d"],
      hidden: 0,
    })
  })

  it("shows the first 3 and counts the rest", () => {
    expect(visibleEnemies(["a", "b", "c", "d", "e", "f"])).toEqual({
      shown: ["a", "b", "c"],
      hidden: 3,
    })
  })
})

const kind = (overrides: Partial<CampaignBattleStorageModel>) =>
  battleNodeKind(battle("X01", "campaign1", "Standard", 0, overrides))

describe("battleNodeKind", () => {
  it("frames a battle as the game's campaign map does", () => {
    expect(kind({})).toBe("standard")
    expect(kind({ boss: "necroWarden" })).toBe("boss")
    expect(kind({ type: "Mirror", boss: "ultraCalgar" })).toBe("boss")
    expect(kind({ type: "Elite" })).toBe("elite")
    expect(kind({ type: "EliteMirror", boss: "blackAbaddon" })).toBe(
      "eliteBoss"
    )
    expect(kind({ type: "Extremis" })).toBe("elite")
    expect(kind({ challenge: true })).toBe("challenge")
    expect(kind({ type: "Extremis", challenge: true })).toBe("challenge")
  })
})

describe("campaignEnergy", () => {
  it("is the cost most battles share, so the odd tutorial battles keep their own", () => {
    expect(
      campaignEnergy([0, 3, 5, 6, 6, 6].map((energyCost) => ({ energyCost })))
    ).toBe(6)
    expect(campaignEnergy([])).toBeUndefined()
  })
})

describe("battleSections", () => {
  it("splits battles where their rarity cap changes, in play order", () => {
    const sections = battleSections([
      { id: "01", rarityCap: "Common" as const },
      { id: "02", rarityCap: "Common" as const },
      { id: "03", rarityCap: "Uncommon" as const },
    ])
    expect(
      sections.map((section) => [
        section.rarityCap,
        section.battles.map((battle) => battle.id),
      ])
    ).toEqual([
      ["Common", ["01", "02"]],
      ["Uncommon", ["03"]],
    ])
  })

  it("keeps a campaign without caps in one section", () => {
    expect(
      battleSections([{ id: "I01" }, { id: "I02", rarityCap: null }])
    ).toEqual([
      {
        rarityCap: undefined,
        battles: [{ id: "I01" }, { id: "I02", rarityCap: null }],
      },
    ])
  })
})
