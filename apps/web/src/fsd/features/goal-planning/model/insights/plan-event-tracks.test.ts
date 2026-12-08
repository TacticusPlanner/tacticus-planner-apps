import { describe, expect, it } from "vitest"
import {
  battleIdSchema,
  campaignIdSchema,
  upgradeIdSchema,
} from "@workspace/game-domain"

import type { CampaignInsight } from "@/entities/campaign-insight"
import type { Battle, EstimateResourceId } from "@/entities/goal-farming"

import { buildEventTracks } from "./plan-event-tracks"

const battleId = battleIdSchema.parse
const admech = campaignIdSchema.parse("eventCampaign1")
const tyranids = campaignIdSchema.parse("eventCampaign2")
const resource = (id: string) => upgradeIdSchema.parse(id) as EstimateResourceId

const battle = (
  campaignGroupId: typeof admech,
  type: "Standard" | "Extremis",
  nodeNumber: number,
  energyCost: number,
  challenge = false
): Battle => ({
  campaignGroupId,
  type,
  challenge,
  nodeNumber,
  battleIndex: nodeNumber - 1,
  energyCost,
  dailyAttempts: 0,
})

const contribution = (
  upgradeId: string,
  node: string,
  nodeBattle: Battle,
  count: number,
  dropRate: number
) => ({
  upgradeId: resource(upgradeId),
  battleId: battleId(node),
  campaignGroupId: nodeBattle.campaignGroupId,
  type: nodeBattle.type,
  challenge: nodeBattle.challenge,
  nodeNumber: nodeBattle.nodeNumber,
  count,
  dropRate,
  value: count * dropRate,
})

const insight = (
  id: string,
  label: string,
  contributions: ReturnType<typeof contribution>[]
): CampaignInsight<EstimateResourceId> => ({
  id,
  label,
  score: 1,
  contributions,
})

describe("buildEventTracks", () => {
  it("splits an event into its Standard and Extremis tracks, each at its own cheapest node", () => {
    const standard3 = battle(admech, "Standard", 3, 6)
    const standard5 = battle(admech, "Standard", 5, 6)
    const extremis4 = battle(admech, "Extremis", 4, 10)
    const challenge2 = battle(admech, "Extremis", 2, 12, true)
    const battlesById = new Map([
      [battleId("S3"), standard3],
      [battleId("S5"), standard5],
      [battleId("E4"), extremis4],
      [battleId("E2B"), challenge2],
    ])

    const tracks = buildEventTracks({
      eventInsights: [
        insight("eventCampaign1", "Admech", [
          // mat1: 4 needed. Standard 3 drops 1/4 (16 runs × 6 = 96), Standard 5 drops 1/2
          // (8 runs × 6 = 48) → Standard 5, 48 energy. Extremis 4 drops 1/2 (8 × 10 = 80).
          contribution("mat1", "S3", standard3, 4, 0.25),
          contribution("mat1", "S5", standard5, 4, 0.5),
          contribution("mat1", "E4", extremis4, 4, 0.5),
          // mat2: 1 needed, only on the Extremis Challenge node 2B: 1 run × 12 = 12.
          contribution("mat2", "E2B", challenge2, 1, 1),
        ]),
      ],
      battlesById,
      provenance: new Map([
        [resource("mat1"), new Set(["goal-a", "goal-b"])],
        [resource("mat2"), new Set(["goal-b"])],
      ]),
      dailyEnergy: 100,
      totalItems: 10,
    })

    // Whole event: mat1 at Standard 5 (48) + mat2 at 2B (12) = 60 energy for 5 of 10 items (50%).
    // Extremis: 4 + 1 = 5 of 10 items (50%), 80 + 12 = 92 energy. Standard: 4 of 10 (40%), 48.
    expect(tracks.map((track) => track.id)).toEqual([
      "eventCampaign1:event",
      "eventCampaign1:extremis",
      "eventCampaign1:standard",
    ])
    const [whole, extremis, standard] = tracks
    expect(whole?.spot.energy).toBe(60)
    expect(
      whole?.materials.map((material) => [material.resourceId, material.tier])
    ).toEqual([
      ["mat1", "standard"],
      ["mat2", "extremis"],
    ])
    expect(extremis?.spot).toEqual({
      resourceCount: 2,
      energy: 92,
      days: 0.92,
      itemCount: 5,
      coverage: 0.5,
    })
    expect(extremis?.goalIds.toSorted((a, b) => a.localeCompare(b))).toEqual([
      "goal-a",
      "goal-b",
    ])
    // Costliest first; the Challenge node folds into Extremis and keeps its flag.
    expect(
      extremis?.materials.map((material) => [
        material.resourceId,
        material.nodeNumber,
        material.challenge,
        material.runs,
        material.energy,
      ])
    ).toEqual([
      ["mat1", 4, false, 8, 80],
      ["mat2", 2, true, 1, 12],
    ])
    expect(standard?.materials).toEqual([
      {
        resourceId: "mat1",
        count: 4,
        battleId: "S5",
        campaignGroupId: "eventCampaign1",
        type: "Standard",
        challenge: false,
        nodeNumber: 5,
        tier: "standard",
        runs: 8,
        energy: 48,
        goalIds: ["goal-a", "goal-b"],
        eventOnly: false,
        reached: true,
      },
    ])
    expect(standard?.spot.coverage).toBe(0.4)
  })

  it("ranks tracks of every event by share of needed items, then by energy per item", () => {
    const admechStandard = battle(admech, "Standard", 1, 6)
    const tyranidsStandard = battle(tyranids, "Standard", 1, 6)
    const tyranidsExtremis = battle(tyranids, "Extremis", 1, 10)
    const tracks = buildEventTracks({
      eventInsights: [
        insight("eventCampaign1", "Admech", [
          contribution("mat1", "A1", admechStandard, 2, 1),
        ]),
        insight("eventCampaign2", "Tyranids", [
          contribution("mat1", "T1", tyranidsStandard, 2, 0.5),
          contribution("mat2", "TX1", tyranidsExtremis, 3, 1),
        ]),
      ],
      battlesById: new Map([
        [battleId("A1"), admechStandard],
        [battleId("T1"), tyranidsStandard],
        [battleId("TX1"), tyranidsExtremis],
      ]),
      provenance: new Map(),
      dailyEnergy: 100,
      totalItems: 10,
    })

    // Tyranids Extremis: 3 items (30%). Admech Standard: 2 items at 12 energy (6/item).
    // Tyranids Standard: 2 items at 24 energy (12/item).
    expect(
      tracks.filter((track) => track.tier !== "event").map((track) => track.id)
    ).toEqual([
      "eventCampaign2:extremis",
      "eventCampaign1:standard",
      "eventCampaign2:standard",
    ])
    expect(tracks[0]?.goalIds).toEqual([])
  })

  it("leaves out a track with no node that drops what the plan needs", () => {
    const standard1 = battle(admech, "Standard", 1, 6)
    const tracks = buildEventTracks({
      eventInsights: [
        insight("eventCampaign1", "Admech", [
          contribution("mat1", "S1", standard1, 2, 0),
        ]),
      ],
      battlesById: new Map([[battleId("S1"), standard1]]),
      provenance: new Map(),
      dailyEnergy: 100,
      totalItems: 2,
    })

    expect(tracks).toEqual([])
  })
})

describe("buildEventTracks with event-only materials", () => {
  it("ranks the track with more event-only items first and lists them first", () => {
    const admechStandard = battle(admech, "Standard", 1, 6)
    const tyranidsStandard = battle(tyranids, "Standard", 1, 6)
    const tracks = buildEventTracks({
      eventInsights: [
        // Admech drops more needed items (4), but none only events drop.
        insight("eventCampaign1", "Admech", [
          contribution("common", "A1", admechStandard, 4, 1),
        ]),
        // Tyranids drops 1 item that no regular campaign does, and a cheap common one.
        insight("eventCampaign2", "Tyranids", [
          contribution("common", "T1", tyranidsStandard, 2, 1),
          contribution("mythic", "T1", tyranidsStandard, 1, 0.25),
        ]),
      ],
      battlesById: new Map([
        [battleId("A1"), admechStandard],
        [battleId("T1"), tyranidsStandard],
      ]),
      provenance: new Map(),
      isEventOnly: (resourceId) => resourceId === "mythic",
      dailyEnergy: 100,
      totalItems: 10,
    })

    expect(
      tracks
        .filter((track) => track.tier === "standard")
        .map((track) => track.id)
    ).toEqual(["eventCampaign2:standard", "eventCampaign1:standard"])
    expect(tracks[0]?.eventOnlyItemCount).toBe(1)
    // Event-only first, though the common one costs more (2 × 6 = 12 vs 4 × 6 = 24: mythic 24).
    expect(tracks[0]?.materials.map((material) => material.resourceId)).toEqual(
      ["mythic", "common"]
    )
  })

  it("marks a material locked when the player has not reached its node, and counts its items", () => {
    const reached = battle(admech, "Standard", 1, 6)
    const locked = battle(admech, "Standard", 2, 6)
    const tracks = buildEventTracks({
      eventInsights: [
        insight("eventCampaign1", "Admech", [
          contribution("common", "A1", reached, 2, 1),
          contribution("mythic", "A2", locked, 3, 1),
        ]),
      ],
      battlesById: new Map([
        [battleId("A1"), reached],
        [battleId("A2"), locked],
      ]),
      provenance: new Map(),
      isReached: (id) => id === battleId("A1"),
      dailyEnergy: 100,
      totalItems: 10,
    })

    const standard = tracks.find((track) => track.tier === "standard")
    expect(
      standard?.materials.map((material) => [
        material.resourceId,
        material.reached,
      ])
    ).toEqual([
      ["mythic", false],
      ["common", true],
    ])
    expect(standard?.lockedItemCount).toBe(3)
  })
})
