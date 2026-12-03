import { describe, expect, it } from "vitest"

import { buildEffectiveCampaignEventProgress } from "./campaign-event-progress"
import type { SyncedCampaignEventProgress } from "./campaign-event-progress"
import type { CampaignEventProgressOverride } from "./types"

import {
  availableCampaignBattles,
  manualBattleIds,
} from "./campaign-event-eligibility"
import { compareCodeUnits } from "@/shared/lib"

// daily-raids-today, "Only the active campaign event is farmable": event node eligibility reads the
// effective progress (a manual count above the synced one, else synced, else none), not the synced
// chunk alone.

const ACTIVE = "eventCampaign1"
const eventIds = new Set([ACTIVE])

const battle = (
  id: string,
  type: string,
  nodeNumber: number,
  challenge = false
) => ({
  id,
  campaignGroupId: ACTIVE,
  type,
  challenge,
  nodeNumber,
  battleIndex: nodeNumber - 1,
})

const synced = (
  type: string,
  completedBattleCount: number,
  completedChallengeBattlesIds: string[] = []
): SyncedCampaignEventProgress => ({
  tacticusCampaignId: ACTIVE,
  type,
  completedBattleCount,
  completedChallengeBattlesIds,
})

const override = (
  type: "Standard" | "Extremis",
  patch: Partial<CampaignEventProgressOverride>
): CampaignEventProgressOverride => ({
  campaignGroupId: ACTIVE,
  type,
  completedBattleCount: null,
  completedChallengeBattlesIds: null,
  ...patch,
})

const eligibleIds = (
  battles: ReturnType<typeof battle>[],
  syncedEntries: SyncedCampaignEventProgress[],
  overrides: CampaignEventProgressOverride[]
) =>
  availableCampaignBattles(
    battles,
    eventIds,
    ACTIVE,
    buildEffectiveCampaignEventProgress(syncedEntries, overrides)
  ).map((entry) => entry.id)

describe("event node eligibility from effective progress", () => {
  it("matches synced-only eligibility exactly when there are no overrides", () => {
    // Regression guard for Today, Raids Plan and the Home raids widget, which all consume this
    // map through useDailyRaids: a profile without overrides must see the same schedule as before.
    const battles = [
      battle("AMS15", "Standard", 15),
      battle("AMS16", "Standard", 16),
      battle("AMS17", "Standard", 17),
      battle("AMS3B", "Standard", 3, true),
      battle("AMS7B", "Standard", 7, true),
      battle("AME1", "Extremis", 1),
    ]
    expect(
      eligibleIds(battles, [synced("Standard", 15, ["AMS3B"])], [])
    ).toEqual(["AMS15", "AMS16", "AMS3B"])
  })

  it("excludes a node with neither synced data nor an override", () => {
    expect(eligibleIds([battle("AME12", "Extremis", 12)], [], [])).toEqual([])
  })

  it("keeps a track without a battle count unreached when an override sets only challenges", () => {
    // No synced entry and no manual count: the regular nodes have no progress source at all, so
    // even node 1 stays unreached; only the manually completed challenge is eligible.
    expect(
      eligibleIds(
        [battle("AME1", "Extremis", 1), battle("AME3B", "Extremis", 3, true)],
        [],
        [override("Extremis", { completedChallengeBattlesIds: ["AME3B"] })]
      )
    ).toEqual(["AME3B"])
  })

  it("keeps a track unreached for a legacy override with both values unset", () => {
    expect(
      eligibleIds(
        [battle("AME1", "Extremis", 1)],
        [],
        [override("Extremis", {})]
      )
    ).toEqual([])
  })

  it("admits a node without synced data once a manual override reaches it", () => {
    expect(
      eligibleIds(
        [battle("AME12", "Extremis", 12)],
        [],
        [override("Extremis", { completedBattleCount: 11 })]
      )
    ).toEqual(["AME12"])
  })

  it("keeps a node synced progress reaches when a stale manual override is lower", () => {
    const battles = [battle("AMS12", "Standard", 12)]
    expect(
      eligibleIds(
        battles,
        [synced("Standard", 15)],
        [override("Standard", { completedBattleCount: 5 })]
      )
    ).toEqual(["AMS12"])
  })

  it("reaches event nodes past node 1 despite a V1-imported 0 override", () => {
    // The V1 import saves V1's default 0 for every event track as a manual override. With nodes
    // 1-3 synced as beaten, node 4 is reached, so "CE nodes only" can farm it.
    const battles = [
      battle("AMS1", "Standard", 1),
      battle("AMS4", "Standard", 4),
      battle("AMS5", "Standard", 5),
    ]
    expect(
      eligibleIds(
        battles,
        [synced("Standard", 3)],
        [override("Standard", { completedBattleCount: 0 })]
      )
    ).toEqual(["AMS1", "AMS4"])
  })

  it("lets a manual override above synced progress reach further nodes", () => {
    expect(
      eligibleIds(
        [battle("AMS12", "Standard", 12)],
        [synced("Standard", 5)],
        [override("Standard", { completedBattleCount: 11 })]
      )
    ).toEqual(["AMS12"])
  })

  it("resolves a challenge override independently of the synced battle count", () => {
    expect(
      eligibleIds(
        [
          battle("AMS16", "Standard", 16),
          battle("AMS17", "Standard", 17),
          battle("AMS7B", "Standard", 7, true),
        ],
        [synced("Standard", 15)],
        [override("Standard", { completedChallengeBattlesIds: ["AMS7B"] })]
      )
    ).toEqual(["AMS16", "AMS7B"])
  })
})

describe("Extremis opens only once the Standard tier is cleared", () => {
  // REQ-215 / #716: the game can report an Extremis track with nothing beaten while the player is
  // still in Standard. That entry alone made Extremis node 1 farmable (and shown in the plan as
  // "Extremis 1") before the player had reached it.
  const standardNodes = Array.from({ length: 30 }, (_, index) =>
    battle(`AMS${index + 1}`, "Standard", index + 1)
  )
  const extremis1 = battle("AME1", "Extremis", 1)
  const extremisIds = (
    syncedEntries: SyncedCampaignEventProgress[],
    overrides: CampaignEventProgressOverride[] = []
  ) =>
    eligibleIds([...standardNodes, extremis1], syncedEntries, overrides).filter(
      (id) => id.startsWith("AME")
    )

  it("keeps Extremis node 1 out while Standard is not cleared", () => {
    expect(
      extremisIds([synced("Standard", 10), synced("Extremis", 0)])
    ).toEqual([])
  })

  it("keeps Standard's own reached nodes in while Extremis stays closed", () => {
    expect(
      eligibleIds(
        [...standardNodes, extremis1],
        [synced("Standard", 0), synced("Extremis", 0)],
        []
      )
    ).toEqual(["AMS1"])
  })

  it("opens Extremis node 1 once every regular Standard node is beaten", () => {
    expect(
      extremisIds([synced("Standard", 30), synced("Extremis", 0)])
    ).toEqual(["AME1"])
  })

  it("counts a manual Standard count towards clearing the tier", () => {
    expect(
      extremisIds(
        [synced("Standard", 12), synced("Extremis", 0)],
        [override("Standard", { completedBattleCount: 30 })]
      )
    ).toEqual(["AME1"])
  })

  it("trusts a beaten Extremis node as proof the tier is open", () => {
    expect(
      eligibleIds(
        [...standardNodes, extremis1, battle("AME2", "Extremis", 2)],
        [synced("Extremis", 1)],
        []
      ).filter((id) => id.startsWith("AME"))
    ).toEqual(["AME1", "AME2"])
  })

  it("gates the Blood Angels event's Extremis tier the same way", () => {
    const bloodAngels = (id: string, type: string, nodeNumber: number) => ({
      ...battle(id, type, nodeNumber),
      campaignGroupId: "eventCampaign7",
    })
    const battles = [
      ...Array.from({ length: 30 }, (_, index) =>
        bloodAngels(
          `BAS${String(index + 1).padStart(2, "0")}`,
          "Standard",
          index + 1
        )
      ),
      bloodAngels("BAE01", "Extremis", 1),
    ]
    const progress = buildEffectiveCampaignEventProgress(
      [
        { ...synced("Standard", 0), tacticusCampaignId: "eventCampaign7" },
        { ...synced("Extremis", 0), tacticusCampaignId: "eventCampaign7" },
      ],
      []
    )
    expect(
      availableCampaignBattles(
        battles,
        new Set(["eventCampaign7"]),
        "eventCampaign7",
        progress
      ).map((entry) => entry.id)
    ).toEqual(["BAS01"])
  })
})

describe("manualBattleIds", () => {
  const standing = (id: string, battleIndex: number) => ({
    id,
    campaignGroupId: "elite2",
    type: "Elite",
    challenge: false,
    nodeNumber: battleIndex + 1,
    battleIndex,
  })

  it("marks the standing frontier and battles recorded below 3 medals", () => {
    const ids = manualBattleIds(
      [standing("FoCE1", 0), standing("FoCE2", 1), standing("FoCE3", 2)],
      new Set(),
      new Map([["elite2:Elite", { highestCompletedBattleIndex: 2 }]]),
      new Map(),
      [
        { battleId: "FoCE1", medals: 2 },
        { battleId: "FoCE2", medals: 3 },
      ]
    )
    expect([...ids].toSorted(compareCodeUnits)).toEqual(["FoCE1", "FoCE3"])
  })

  it("never treats an event battle as a standing frontier", () => {
    const ids = manualBattleIds(
      [battle("AMS1", "Standard", 1)],
      eventIds,
      new Map([[`${ACTIVE}:Standard`, { highestCompletedBattleIndex: 0 }]]),
      new Map(),
      []
    )
    expect(ids.size).toBe(0)
  })

  it("marks an event track's next unbeaten regular node, not its beaten ones or challenges", () => {
    const ids = manualBattleIds(
      [
        battle("AMS3", "Standard", 3),
        battle("AMS4", "Standard", 4),
        battle("AMS3B", "Standard", 3, true),
        battle("AME1", "Extremis", 1),
      ],
      eventIds,
      new Map(),
      buildEffectiveCampaignEventProgress(
        [synced("Standard", 3, ["AMS3B"]), synced("Extremis", 0)],
        []
      ),
      []
    )
    expect([...ids].toSorted(compareCodeUnits)).toEqual(["AME1", "AMS4"])
  })

  it("leaves an event node unmarked when its track has no battle count", () => {
    const ids = manualBattleIds(
      [battle("AME1", "Extremis", 1)],
      eventIds,
      new Map(),
      buildEffectiveCampaignEventProgress(
        [],
        [override("Extremis", { completedChallengeBattlesIds: ["AME3B"] })]
      ),
      []
    )
    expect(ids.size).toBe(0)
  })
})
