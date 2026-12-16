import { describe, expect, it } from "vitest"

import {
  offerRewardKind,
  offerRewardUnit,
  paysRewardKind,
  paysUnit,
} from "./offer-reward-kinds"

describe("offerRewardKind", () => {
  it.each([
    ["heroAscensionOrbEpic_Chaos", "orbs"],
    ["ascensionOrbsLegendary", "orbs"],
    ["draft_ascensionOrbsMythic", "orbs"],
    ["orbsUncommonToLegendary", "orbs"],
    ["UpgradesDeathGuardRank12C", "upgrades"],
    ["dropTableUpgradesNecronsRank3To5C", "upgrades"],
    ["upgArmL134C", "upgrades"],
    ["upgradesRare", "upgrades"],
    ["chest_bp_upgrades_xenos_dmg", "upgrades"],
    ["I_Booster_Crit_E004", "items"],
    ["R_Crit_Vitarus", "items"],
    ["itemsEpic_I_Block", "items"],
    ["itemAscensionResource_Mythic", "items"],
    ["abilityTokenLegendary_Imperial", "abilityBadges"],
    ["draft_abilityTokensEpic", "abilityBadges"],
    ["machinesOfWarToken_Xenos", "mowComponents"],
    ["draft_machinesOfWarTokens", "mowComponents"],
    ["machinesOfWarAmmo", "mowComponents"],
  ])("files %s under %s", (type, kind) => {
    expect(offerRewardKind(type)).toBe(kind)
  })

  it.each(["gems", "shards_orksWeirdboy", "ShardsMoW", "stamina_mow", "gold"])(
    "files %s under no kind",
    (type) => {
      expect(offerRewardKind(type)).toBeNull()
    }
  )
})

describe("offerRewardUnit", () => {
  it("reads the unit of shards, Mythic shards and unlocks only", () => {
    expect(offerRewardUnit("shards_orksWeirdboy")).toBe("orksWeirdboy")
    expect(offerRewardUnit("mythicShards_thousAhriman")).toBe("thousAhriman")
    expect(offerRewardUnit("hero_darkaCompanion")).toBe("darkaCompanion")
    expect(offerRewardUnit("ShardsAll")).toBeUndefined()
  })

  it("tells whether rewards pay a unit or a kind", () => {
    const rewards = [{ type: "gems" }, { type: "shards_orksWeirdboy" }]
    expect(paysUnit(rewards, "orksWeirdboy")).toBe(true)
    expect(paysUnit(rewards, "thousAhriman")).toBe(false)
    expect(paysRewardKind([{ type: "upgHpR017C" }], "upgrades")).toBe(true)
    expect(paysRewardKind(rewards, "orbs")).toBe(false)
  })
})
