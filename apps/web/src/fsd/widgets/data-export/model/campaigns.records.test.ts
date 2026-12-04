import type {
  CampaignBattleStorageModel,
  CampaignDefinitionStorageModel,
} from "@workspace/game-catalog"
import type { PlayerDataChunkDto } from "@workspace/player-data"
import { describe, expect, it } from "vitest"

import { buildCampaignProgress } from "./campaigns.records"
import type { CampaignInputs } from "./campaigns.records"
import { idNames } from "./export-names"

const definitions = [
  { groupId: "elite1", releaseType: "storyline", types: ["Elite"] },
  { groupId: "campaign2", releaseType: "storyline", types: ["Standard"] },
  { groupId: "eventCampaign1", releaseType: "event", types: [] },
] as unknown as CampaignDefinitionStorageModel[]

const battle = (
  campaignGroupId: string,
  type: string,
  battleIndex: number,
  challenge = false
) => ({
  id: `${campaignGroupId}-${type}-${battleIndex}${challenge ? "B" : ""}`,
  campaignGroupId,
  type,
  battleIndex,
  challenge,
  lightningVictoryTurns: null,
})

const battles = [
  ...Array.from({ length: 75 }, (_, index) => battle("elite1", "Elite", index)),
  ...Array.from({ length: 4 }, (_, index) =>
    battle("eventCampaign1", "Standard", index)
  ),
  battle("eventCampaign1", "Standard", 0, true),
  battle("eventCampaign1", "Standard", 1, true),
] as unknown as CampaignBattleStorageModel[]

function inputs(overrides: Partial<CampaignInputs> = {}): CampaignInputs {
  return {
    definitions,
    battles,
    progress: [
      {
        tacticusCampaignId: "elite1",
        type: "Elite",
        highestCompletedBattleIndex: 50,
      },
    ] as unknown as PlayerDataChunkDto<"campaign-progress">,
    eventProgress: [
      {
        tacticusCampaignId: "eventCampaign1",
        type: "Standard",
        completedBattleCount: 3,
        completedChallengeBattlesIds: ["eventCampaign1-Standard-0B", "other"],
      },
    ] as unknown as PlayerDataChunkDto<"campaign-events-progress">,
    eventOverrides: [],
    battleOverrides: [],
    ...overrides,
  }
}

describe("buildCampaignProgress", () => {
  it("writes a storyline campaign's battles cleared and medals", () => {
    const { campaigns } = buildCampaignProgress(inputs(), idNames)
    expect(campaigns).toEqual([
      {
        campaignId: "elite1",
        name: "elite1 Elite",
        type: "Elite",
        battlesCompleted: 50,
        battlesTotal: 75,
        percent: 67,
        medals: 150,
        maxMedals: 225,
        challengesCompleted: null,
        challengesTotal: null,
      },
    ])
  })

  it("counts only the battles that exist below the frontier", () => {
    const [row] = buildCampaignProgress(
      inputs({
        battles: [0, 1, 2, 4].map((index) =>
          battle("elite1", "Elite", index)
        ) as unknown as CampaignBattleStorageModel[],
        progress: [
          {
            tacticusCampaignId: "elite1",
            type: "Elite",
            highestCompletedBattleIndex: 4,
          },
        ] as unknown as PlayerDataChunkDto<"campaign-progress">,
      }),
      idNames
    ).campaigns
    expect(row).toMatchObject({ battlesCompleted: 3, battlesTotal: 4 })
  })

  it("leaves medals empty while saved medal progress is not loaded", () => {
    const [row] = buildCampaignProgress(
      inputs({ battleOverrides: null }),
      idNames
    ).campaigns
    expect(row).toMatchObject({ medals: null, maxMedals: null })
  })

  it("writes one row per event track with progress, counting challenges", () => {
    const { eventCampaigns } = buildCampaignProgress(inputs(), idNames)
    expect(eventCampaigns).toHaveLength(1)
    expect(eventCampaigns[0]).toMatchObject({
      campaignId: "eventCampaign1",
      type: "EventStandard",
      battlesCompleted: 3,
      battlesTotal: 4,
      percent: 75,
      challengesCompleted: 1,
      challengesTotal: 2,
    })
  })

  it("is empty without synced progress", () => {
    expect(
      buildCampaignProgress(
        inputs({ progress: null, eventProgress: null }),
        idNames
      )
    ).toEqual({ campaigns: [], eventCampaigns: [] })
  })
})
