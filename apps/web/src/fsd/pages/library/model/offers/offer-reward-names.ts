import type { TFunction } from "i18next"

/** What an offer's reward names are built with, in the player's language. */
export type OfferRewardNames = {
  t: TFunction<["library", "progression", "factions", "shops"]>
  /** The label of a reward the planner already names (`gems` in `sharedInSocial_gems`). */
  labelOf: (rewardType: string) => string
}

const RARITY = "Common|Uncommon|Rare|Epic|Legendary|Mythic"
const ALLIANCE = "Imperial|Xenos|Chaos"

const RANDOM_ITEM = new RegExp(`^items(${RARITY})(?:_(I_\\w+))?$`)
const RANDOM_HERO = new RegExp(`^heroes(${RARITY})$`)
const RANDOM_RESOURCE = new RegExp(
  `^(abilityTokens|ascensionOrbs|orbs)(${ALLIANCE})?(${RARITY})(?:To(${RARITY}))?$`
)
const ALLIANCE_CRATE = new RegExp(
  `^dropTable(${ALLIANCE})Crate(${RARITY})(?:To(${RARITY}))?$`
)
const SHARD_POOL = /^Shards([A-Z]\w*)$/
const UPGRADE_CHEST = /^chest_bp_upgrades_(?:(marines|imperial|xenos|chaos)_)?/
const SHARED = /^sharedIn(?:Guild|Social)_(.+)$/
const SHOP_CHEST = /^shopChest(Wood|Bronze|Silver|Gold|Diamond|Mythic)$/

type FixedRewardKey =
  | "avatar"
  | "avatarFrame"
  | "profileOrnament"
  | "eventCurrencyBonus"
  | "guildWarBonus"
  | "eventCurrencyPerObjective"
  | "eventPoints"
  | "battlePassPoints"
  | "premiumMissions"
  | "starterPass"
  | "tokenRefresh"
  | "pickResources"
  | "legendaryEventToken"
  | "arenaToken"
  | "mowEventToken"
  | "redemptionToken"
  | "loyaltyCurrency"
  | "crusadeBomb"
  | "heroShards"
  | "hreCurrency"
  | "legendaryEventCurrency"
  | "gold"
  | "intel"
  | "xpBooks"
  | "mowTokenPick"

/** Rewards named by what their id starts with. */
const FIXED: readonly (readonly [RegExp, FixedRewardKey])[] = [
  [/^avatarFrame_/, "avatarFrame"],
  [/^avatar_/, "avatar"],
  [/^playerProfileOrnament_/, "profileOrnament"],
  [/^guildWarCurrencyBonus$/, "guildWarBonus"],
  [/EcBonus(?:_w\d+)?$/, "eventCurrencyBonus"],
  [/^legEcPerObjective$/, "eventCurrencyPerObjective"],
  [/^tieredRewardPoints_|^draft_HSE_/, "eventPoints"],
  [/^xp_battlepass$/, "battlePassPoints"],
  [/^hrePremium_|^quest_leg_.+_premium_|^seasonalPremium$/, "premiumMissions"],
  [/^battlePassPremiumStarter$/, "starterPass"],
  [/^liveEventFeature_/, "tokenRefresh"],
  [/^draft_offer/, "pickResources"],
  [/^stamina_leg$/, "legendaryEventToken"],
  [/^stamina_pvp$/, "arenaToken"],
  [/^stamina_mow$/, "mowEventToken"],
  [/^redemption_token$/, "redemptionToken"],
  [/^loyaltyCurrency$/, "loyaltyCurrency"],
  [/^crusadeBomb$/, "crusadeBomb"],
  [/^(?:hre|legendaryEvent)Shards$/, "heroShards"],
  [/^hreCurrency$/, "hreCurrency"],
  [/^legendaryEventCurrency$/, "legendaryEventCurrency"],
  [/^goldRewardForDailyAdWatch$/, "gold"],
  [/^intel$/, "intel"],
  [/^xpBooksAll$/, "xpBooks"],
  [/^draft_machinesOfWarTokens$/, "mowTokenPick"],
]

const fixedKey = (type: string) =>
  FIXED.find(([pattern]) => pattern.test(type))?.[1]

/** Rewards that are one thing to have or a pool to roll, so "1" in front of them says nothing. */
const UNCOUNTED: ReadonlySet<FixedRewardKey> = new Set([
  "premiumMissions",
  "starterPass",
  "tokenRefresh",
  "pickResources",
  "gold",
])

/**
 * How a reward's amount reads before its name: a count, a percentage added to what an event pays
 * ("+10%"), or nothing for an unlock.
 */
export function offerRewardAmountKind(
  type: string
): "count" | "percent" | "none" {
  if (type.startsWith("hero_")) return "none"
  const key = fixedKey(type)
  if (key === "eventCurrencyBonus") return "percent"
  return key !== undefined && UNCOUNTED.has(key) ? "none" : "count"
}

/**
 * The name of a reward only offers pay (a random roll, a pass's bonus, a profile item), for `count`
 * of it. Undefined for the rewards the planner names everywhere, and for one nobody has named yet:
 * those would show their id's words, which `offer-reward-names.test.ts` fails on.
 */
export function offerRewardName(
  type: string,
  count: number,
  { t, labelOf }: OfferRewardNames
): string | undefined {
  const rarity = (name: string | undefined) =>
    t(`progression:rarities.${name ?? ""}` as never) as string
  const alliance = (name: string) =>
    t(`shops:reward.alliance.${name}` as never) as string

  const item = RANDOM_ITEM.exec(type)
  if (item)
    return item[2] === undefined
      ? t("library:offers.reward.randomItem", {
          count,
          rarity: rarity(item[1]),
        })
      : t("library:offers.reward.randomItemOfType", {
          rarity: rarity(item[1]),
          type: t(`library:offers.reward.itemType.${item[2]}` as never, {
            count,
          }),
        })

  const heroRarity = RANDOM_HERO.exec(type)?.[1]
  if (heroRarity !== undefined)
    return t("library:offers.reward.randomHero", {
      count,
      rarity: rarity(heroRarity),
    })

  const resource = RANDOM_RESOURCE.exec(type)
  if (resource) {
    const from = rarity(resource[3])
    const range =
      resource[4] === undefined
        ? from
        : t("library:offers.reward.range", { from, to: rarity(resource[4]) })
    const of =
      resource[2] === undefined ? range : `${alliance(resource[2])}, ${range}`
    return resource[1] === "abilityTokens"
      ? t("library:offers.reward.randomBadge", { count, of })
      : t("library:offers.reward.randomOrb", { count, of })
  }

  const crate = ALLIANCE_CRATE.exec(type)
  if (crate?.[1] !== undefined) {
    const from = rarity(crate[2])
    return t("library:offers.reward.allianceCrate", {
      alliance: alliance(crate[1]),
      of:
        crate[3] === undefined
          ? from
          : t("library:offers.reward.range", { from, to: rarity(crate[3]) }),
    })
  }

  const pool = SHARD_POOL.exec(type)?.[1]
  if (pool === "All") return t("library:offers.reward.randomShards")
  if (pool === "IfUnlocked") return t("library:offers.reward.ownedShards")
  if (pool === "MoW") return t("library:offers.reward.mowShards")
  if (pool !== undefined) {
    let of = t(`factions:${pool}` as never, { defaultValue: pool }) as string
    if (new RegExp(`^(?:${RARITY})$`).test(pool)) of = rarity(pool)
    else if (new RegExp(`^(?:${ALLIANCE})$`).test(pool)) of = alliance(pool)
    return t("library:offers.reward.randomShardsOf", { of })
  }

  const chest = UPGRADE_CHEST.exec(type)
  if (chest) {
    if (chest[1] === undefined) return t("library:offers.reward.upgradeChest")
    const of =
      chest[1] === "marines"
        ? t("library:offers.reward.spaceMarines")
        : alliance(chest[1].charAt(0).toUpperCase() + chest[1].slice(1))
    return t("library:offers.reward.upgradeChestOf", { of })
  }

  const shared = SHARED.exec(type)?.[1]
  if (shared !== undefined)
    return t("library:offers.reward.forGuild", { reward: labelOf(shared) })

  const shopChest = SHOP_CHEST.exec(type)?.[1]
  if (shopChest !== undefined)
    return t(
      `library:offers.names.shopChest.${shopChest.toLowerCase()}` as never
    )

  const fixed = fixedKey(type)
  return fixed === undefined
    ? undefined
    : t(`library:offers.reward.fixed.${fixed}`, { count })
}
