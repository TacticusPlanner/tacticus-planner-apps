import { expect, it } from "vitest"

import { renderHook, waitFor } from "@/test/render"
import { seedGameCatalog } from "@/test/seed"

import { useLibraryOffers } from "./use-library-offers"

/**
 * One reward type of every family the game's offers pay (1.45). A new family in the data belongs
 * here with a name in `offer-reward-names.ts`: until it has one, the page shows its id's words.
 */
const REWARD_TYPES = [
  "I_Crit_U007",
  "R_Booster_Crit_ChaliceOfBaal",
  "ShardsAll",
  "ShardsBloodAngels",
  "ShardsIfUnlocked",
  "ShardsImperial",
  "ShardsLegendary",
  "ShardsMoW",
  "UpgradesAdeptusAstartesRank18",
  "UpgradesAdeptusAstartesRank18C",
  "abilityTokenLegendary_Imperial",
  "abilityTokensChaosCommonToUncommon",
  "abilityTokensUncommon",
  "ascensionOrbsChaosEpicToLegendary",
  "ascensionOrbsUncommon",
  "avatarFrame_frameElderShop",
  "avatar_june_2026_01",
  "battlePassEcBonus",
  "battlePassPremiumStarter",
  "campaignEventEcBonus",
  "chest_bp_upgrades_marines_arm",
  "chest_bp_upgrades_rare_faction",
  "crusadeBomb",
  "crusadeCurrency",
  "crusadeNpc",
  "draft_HSE_emperor_dark_gods_tier_high",
  "draft_abilityTokensCommon",
  "draft_ascensionOrbsUncommon",
  "draft_machinesOfWarTokens",
  "draft_offerDKoK_mix_large",
  "dropTableChaosCrateCommonToUncommon",
  "dropTableChaosCrateMythic",
  "dropTableUpgradesAstraMilitarumRank3To5C",
  "dust",
  "elderShopCurrency",
  "eventSummoningToken_AdeptusAstartes",
  "expeditionSpeedUp",
  "gems",
  "gold",
  "goldRewardForDailyAdWatch",
  "guildCredits",
  "guildWarCurrency",
  "guildWarCurrencyBonus",
  "hero_blackHaarken",
  "heroesUncommon",
  "hreCurrency",
  "hreEcBonus_w1",
  "hrePremium_hre_premium_week1",
  "hreShards",
  "intel",
  "itemAscensionResource_Uncommon",
  "itemsEpic",
  "itemsUncommon_I_Block",
  "itemsUncommon_I_Booster_Block",
  "itemsUncommon_I_Booster_Crit",
  "itemsUncommon_I_Crit",
  "itemsUncommon_I_Defensive",
  "legEcBonus",
  "legEcPerObjective",
  "legendaryEventCurrency",
  "legendaryEventShards",
  "liveEventFeature_stamina.staminaAdRefresh.freeAdViewRefresh",
  "loyaltyCurrency",
  "machinesOfWarAmmo",
  "machinesOfWarToken_Imperial",
  "mowEcBonus",
  "mythicDust",
  "mythicShards_custoTrajann",
  "orbsUncommonToLegendary",
  "playerProfileOrnament_darkaCompanion",
  "playerProfileTheme_august_2026",
  "quest_leg_dante_premium_01",
  "raidTicket",
  "redemption_token",
  "seasonalEcBonus",
  "seasonalEventCurrencyAugust2026",
  "seasonalPremium",
  "shards_adeptCelestine",
  "sharedInGuild_guildCredits",
  "sharedInSocial_gems",
  "sharedInSocial_gold",
  "sharedInSocial_intel",
  "sharedInSocial_stamina",
  "sharedInSocial_summoningToken",
  "shopChestBronze",
  "shopChestDiamond",
  "shopChestGold",
  "shopChestMythic",
  "shopChestSilver",
  "shopChestWood",
  "specialSummoningToken",
  "stamina",
  "stamina_leg",
  "stamina_lhe",
  "stamina_mow",
  "stamina_pvp",
  "stamina_survival",
  "stamina_treasureBeach",
  "stamina_waves",
  "summoningToken",
  "tieredRewardPoints_campaign_event",
  "tieredRewardPoints_squig_smash",
  "upgArmE032C",
  "upgDmgE032C",
  "upgHpL112",
  "upgradesLegendary",
  "xpBooksAll",
  "xpLegendary",
  "xp_battlepass",
  "xp_crusadePoints",
]

/** Every home screen event the offers sell for (1.45), by the offer ids' name for it. */
const HOME_SCREEN_EVENTS = {
  "11th_edition": "11th Edition",
  arsenal_of_war: "Arsenal of War",
  da_red_gobbo: "Da Red Gobbo",
  defeat_waves_2: "Against the Tide (run 2)",
  defeat_waves: "Against the Tide",
  emperor_dark_gods: "For the Emperor / For the Dark Gods",
  faction_boost_adeptus_mechanicus: "Faction Boost (Adeptus Mechanicus)",
  faction_boost_dark_angels: "Faction Boost (Dark Angels)",
  faction_boost_space_wolves: "Faction Boost (Space Wolves)",
  faction_boost_world_eaters: "Faction Boost (World Eaters)",
  faction_focus_october_2026: "Faction Focus (October 2026)",
  faction_focus: "Faction Focus",
  kill_tyranids: "Purge Order",
  machine_hunt: "Machine Hunt",
  rarity_training_rush: "Training Rush",
  squig_smash: "Squig Smash",
  trait_boost_flying: "Trait Boost: Flying",
  trait_boost_psyker: "Trait Boost: Psyker",
  trait_boost_rapidassault: "Trait Boost: Rapid Assault",
  trait_boost_terminator_armour: "Terminator Boost",
  warp_surge: "Warp Surge",
  xenos_hunt: "Xenos Hunt",
}

async function renderOffers(rewards: readonly string[] = []) {
  await seedGameCatalog({
    offers: [
      {
        id: "product_all",
        category: "Bundles",
        priceUsdCents: 999,
        eventKind: null,
        eventNumber: null,
        eventWeek: null,
        rewards: rewards.map((type) => ({
          type,
          min: 1,
          max: 1,
          bs: 1,
          basis: "market",
          via: null,
        })),
        valueBs: 1,
      },
    ],
  })
  const { result } = renderHook(() => useLibraryOffers())
  await waitFor(() => expect(result.current.read.status).toBe("ready"))
  return result
}

/** The reward format of an offer no event sells. */
const formatIn = ({
  current,
}: {
  current: ReturnType<typeof useLibraryOffers>
}) =>
  current.formatOf({
    id: "product_all",
    category: "Bundles",
    priceUsdCents: 999,
    eventKind: null,
    eventNumber: null,
    eventWeek: null,
    rewards: [],
    valueBs: 0,
  })

it("names every kind of reward the offers pay", async () => {
  const result = await renderOffers(REWARD_TYPES)
  expect(
    REWARD_TYPES.filter((type) => formatIn(result).reward(type).unnamed)
  ).toEqual([])
})

it("says so for a reward nobody has named", async () => {
  const result = await renderOffers()
  expect(formatIn(result).reward("newThing_x").unnamed).toBe(true)
})

it("fits a reward's name to its amount", async () => {
  const result = await renderOffers()
  const { reward } = formatIn(result)
  expect(reward("itemsLegendary", 1).label).toBe("Random Legendary item")
  expect(reward("itemsLegendary", 4).label).toBe("Random Legendary items")
  expect(reward("summoningToken", 8).label).toBe("Requisition Orders")
  expect(reward("draft_abilityTokensRare", 1).label).toBe("Rare ability badge")
  expect(reward("draft_abilityTokensRare", 4).label).toBe("Rare ability badges")
})

it("puts an amount before a reward only where it says something", async () => {
  const result = await renderOffers()
  const { amount, reward } = formatIn(result)
  const once = (type: string) => amount({ type, min: 1, max: 1 })
  expect(amount({ type: "gems", min: 50, max: 200 })).toBe("50–200")
  expect(amount({ type: "seasonalEcBonus", min: 10, max: 10 })).toBe("+10%")
  expect(once("seasonalPremium")).toBeNull()
  expect(once("hero_ultraTigurius")).toBeNull()
  expect(once("stamina_pvp")).toBe("1")
  expect(reward("stamina_pvp", 1).label).toBe("Arena token")
  expect(reward("stamina_leg", 6).label).toBe("Legendary Event tokens")
  expect(reward("itemsEpic_I_Crit", 3).label).toBe("Random crit items (Epic)")
})

it("names every home screen event as the events calendar does", async () => {
  const result = await renderOffers()
  expect(
    Object.fromEntries(
      Object.keys(HOME_SCREEN_EVENTS).map((event) => [
        event,
        result.current.eventName({ kind: "hse", event }),
      ])
    )
  ).toEqual(HOME_SCREEN_EVENTS)
})
