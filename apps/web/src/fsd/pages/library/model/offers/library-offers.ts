import type { OfferStorageModel } from "@workspace/game-catalog"

import { readOneOf, writeUrlQuery } from "@/shared/lib"

import { OFFER_EVENT_KINDS } from "./offer-events"
import { OFFER_REWARD_KINDS } from "./offer-reward-kinds"
import type { OfferRewardKind } from "./offer-reward-kinds"

/** A served offer, as the Offers page reads it. */
export type LibraryOffer = OfferStorageModel
export type LibraryOfferReward = LibraryOffer["rewards"][number]

/**
 * Blackstone per US dollar: the $9.99 Blackstone pack's rate (1,250 BS). Larger packs pay up to 145
 * per dollar, so this is the conservative rate a player gets for a typical purchase.
 */
export const BLACKSTONE_PER_USD = 125

/** Offers "Show more" adds with each press, and a group opened by hand starts with. */
export const LIBRARY_OFFERS_PAGE_SIZE = 50

export const LIBRARY_OFFER_SORTS = ["multiple", "value", "price"] as const
export type LibraryOfferSort = (typeof LIBRARY_OFFER_SORTS)[number]

/** The kinds of event the Event filter keeps, and `none` for offers no event sells. */
export const LIBRARY_OFFER_EVENT_FILTERS = [
  ...OFFER_EVENT_KINDS,
  "none",
] as const
type LibraryOfferEventFilter = (typeof LIBRARY_OFFER_EVENT_FILTERS)[number]

/** List prices for everyone, or For you prices for a signed-in player. */
export const LIBRARY_OFFER_PRICES = ["list", "forYou"] as const
export type LibraryOfferPrices = (typeof LIBRARY_OFFER_PRICES)[number]

/** The Offers list's search, filters, sort and open offer, carried in the URL. */
export type LibraryOffersQuery = {
  q: string
  /** The category to keep; "" for every category. */
  category: string
  /** The kind of event to keep; "" for every offer. */
  event: LibraryOfferEventFilter | ""
  /** The character or MoW whose shards or unlock the offer pays; "" for every offer. */
  unit: string
  /** The kind of reward the offer pays; "" for every offer. */
  reward: OfferRewardKind | ""
  sort: LibraryOfferSort
  /** "" until the player picks: For you when signed in, List when not (see {@link shownPrices}). */
  prices: LibraryOfferPrices | ""
  /** The offer whose details are open; "" when none. */
  offer: string
}

export const DEFAULT_LIBRARY_OFFERS_QUERY: LibraryOffersQuery = {
  q: "",
  category: "",
  event: "",
  unit: "",
  reward: "",
  sort: "multiple",
  prices: "",
  offer: "",
}

export const CLEARED_LIBRARY_OFFER_FILTERS: Partial<LibraryOffersQuery> = {
  q: "",
  category: "",
  event: "",
  unit: "",
  reward: "",
}

export function readLibraryOffersQuery(
  params: URLSearchParams
): LibraryOffersQuery {
  return {
    q: params.get("q") ?? "",
    category: params.get("category") ?? "",
    event: readOneOf(
      params.get("event"),
      [...LIBRARY_OFFER_EVENT_FILTERS, ""] as const,
      ""
    ),
    unit: params.get("unit") ?? "",
    reward: readOneOf(
      params.get("reward"),
      [...OFFER_REWARD_KINDS, ""] as const,
      ""
    ),
    sort: readOneOf(params.get("sort"), LIBRARY_OFFER_SORTS, "multiple"),
    prices: readOneOf(
      params.get("prices"),
      [...LIBRARY_OFFER_PRICES, ""] as const,
      ""
    ),
    offer: params.get("offer") ?? "",
  }
}

export const writeLibraryOffersQuery = (
  params: URLSearchParams,
  patch: Partial<LibraryOffersQuery>
): URLSearchParams => writeUrlQuery(params, patch, DEFAULT_LIBRARY_OFFERS_QUERY)

export const libraryOffersQueryNarrows = (query: LibraryOffersQuery) =>
  query.q.trim() !== "" ||
  query.category !== "" ||
  query.event !== "" ||
  query.unit !== "" ||
  query.reward !== ""

/** How many of the Filters panel's filters are set (the search is not one of them). */
export const activeOfferFilters = (query: LibraryOffersQuery) =>
  [query.event, query.category, query.reward, query.unit].filter(
    (value) => value !== ""
  ).length

/**
 * The prices the page shows: For you for a signed-in player unless they picked List, and always List
 * for anyone signed out, so a shared For you link opens on list prices.
 */
export const shownPrices = (
  query: Pick<LibraryOffersQuery, "prices">,
  signedIn: boolean
): LibraryOfferPrices =>
  signedIn && query.prices !== "list" ? "forYou" : "list"

/** What the offer is worth in US dollars at {@link BLACKSTONE_PER_USD}. */
export const offerWorthUsd = (offer: Pick<LibraryOffer, "valueBs">) =>
  offer.valueBs / BLACKSTONE_PER_USD

/** What an offer costs, as the page compares offers: real money, or a shop product's currency. */
export type OfferPrice = Pick<LibraryOffer, "priceUsdCents" | "cost">

/** True when the offer costs nothing: a free gift or a battle pass's free track. */
export const isFreeOffer = (offer: OfferPrice) =>
  offer.priceUsdCents <= 0 && (offer.cost == null || offer.cost.amount === 0)

/**
 * The offer's price in US dollars: its real-money price, or what a shop product's cost is worth in
 * Blackstone at {@link BLACKSTONE_PER_USD}. 0 for a free offer or a currency with no Blackstone price.
 */
export function offerPriceUsd(offer: OfferPrice): number {
  if (offer.priceUsdCents > 0) return offer.priceUsdCents / 100
  return (offer.cost?.bs ?? 0) / BLACKSTONE_PER_USD
}

/**
 * Worth over price (2 = worth twice what it costs): for a shop product, its value over its cost in
 * Blackstone. Null for a free offer or a cost with no Blackstone price.
 */
export function offerMultiple(
  offer: Pick<LibraryOffer, "valueBs"> & OfferPrice
): number | null {
  const price = offerPriceUsd(offer)
  if (price <= 0) return null
  return offerWorthUsd(offer) / price
}

/** A reward's amount at the midpoint of its range. */
export const rewardAmount = (reward: Pick<LibraryOfferReward, "min" | "max">) =>
  (reward.min + reward.max) / 2

/** A reward's whole value in Blackstone (its amount at the midpoint times its price); null when unpriced. */
export const rewardValueBs = (reward: LibraryOfferReward) =>
  reward.bs === null ? null : reward.bs * rewardAmount(reward)

/** The offer's rewards, most valuable first; unpriced ones last, in the offer's order. */
export function rewardsByValue(
  rewards: readonly LibraryOfferReward[]
): LibraryOfferReward[] {
  return rewards.toSorted(
    (a, b) => (rewardValueBs(b) ?? -1) - (rewardValueBs(a) ?? -1)
  )
}

/** The categories the offers use, by their shown label (the game's category string by default). */
export function offerCategories(
  offers: readonly LibraryOffer[],
  locale: string,
  labelOf: (category: string) => string = (category) => category
): string[] {
  return [...new Set(offers.map((offer) => offer.category))].toSorted((a, b) =>
    labelOf(a).localeCompare(labelOf(b), locale)
  )
}

/** The locale key of a game category string: its words in camelCase ("HRE Offers" → "hreOffers"). */
export function offerCategoryKey(category: string): string {
  return category
    .split(/[^a-z0-9]+/i)
    .filter((word) => word !== "")
    .map((word, index) => {
      const lower = word.toLowerCase()
      return index === 0
        ? lower
        : lower.charAt(0).toUpperCase() + lower.slice(1)
    })
    .join("")
}

// ---- names ---------------------------------------------------------------------------------------

/**
 * The size of a deal the game shows a player by what they spend (low, mid, high, top spenders): the
 * id's last part, before a version or `alt` mark (`leg_bundle_LD_v2`).
 */
const SIZE_SUFFIX = /_(?:LD|MD|HD|SHD)(?=(?:_v\d+|_alt)?$)/i
/** A home screen event's sizes: `homescreen_event_warp_surge_tier_high_bundle`. */
const HSE_SIZE =
  /^((?:product_)?homescreen_event_.+)_tier_(?:low|mid|high)(?=_)/

/**
 * What the sizes of one deal share: the id without its size. A home screen event's sized offers keep
 * a `_tiers` mark, as the same event can also have an unsized offer that is another deal.
 */
export const offerDealId = (id: string) =>
  id.replace(SIZE_SUFFIX, "").replace(HSE_SIZE, "$1_tiers")

/** Id parts the game uses that read as words once split (the fallback for id shapes with no template). */
const ID_WORDS: Readonly<Record<string, string>> = {
  hre: "HRE",
  hse: "HSE",
  lhe: "Quest",
  bp: "battle pass",
  ep: "extra premium",
  gems: "Blackstone",
  ec: "event currency",
  mow: "MoW",
  mowe: "MoW event",
}

/** The daily HRE offer variants the game sells. */
const HRE_DAILY_VARIANTS = [
  "ecFocus",
  "ecMixHigh",
  "ecMixLow",
  "staminaFocus",
] as const
type HreDailyVariant = (typeof HRE_DAILY_VARIANTS)[number]

/** A word of a fallback name: plain text, or a unit id to show by the unit's name. */
type OfferNameWord = { text: string } | { unit: string }

/**
 * What an offer's name is built from, as the game has no names for its offers in the data: a known
 * id shape (battle pass, Quest bundle, HRE offer, calendar day, Power Level offer) the UI names with
 * its own copy, or else the id's words (prefixes and the spend tier dropped, camelCase and
 * underscores split), with unit ids kept apart so the UI can show the unit's name.
 */
export type OfferNameParts =
  | {
      kind: "battlePass"
      number: number
      track: "premium" | "extraPremium" | "extraPremiumUpgrade" | "free"
    }
  /** An event's progress chest bought with its currency (a Legendary, seasonal or HRE event's). */
  | {
      kind: "progressChest"
      number: number
      week: number | null
      /** The game calls the HRE's chests crates. */
      crate: boolean
    }
  /** A Blackstone shop chest, by its tier (`wood` … `mythic`). */
  | { kind: "shopChest"; tier: ShopChestTier }
  /** A step of a Blackstone gold or energy refill ladder. */
  | { kind: "refill"; resource: "gold" | "energy"; pack: number; step: number }
  | { kind: "questBundle"; number: number }
  | {
      kind: "hre"
      offer: "bundle" | "ecBonus" | "weeklyPass"
      number: number | null
      week: number | null
    }
  | { kind: "hreDaily"; variant: HreDailyVariant }
  | {
      kind: "calendar"
      /** "advent", "blackstoneWeek", a month (`june`) or another season (`holidays`). */
      season: string
      day: number
      /** The id's code for the offer within the day (`M1 L`); "" when none. */
      variant: string
    }
  | { kind: "powerLevel"; level: number; variant: string }
  | {
      kind: "campaign"
      /** The campaign's group id (`campaign2`, `eventCampaign1`). */
      groupId: string
      offer: OfferCampaignKind
      /** The rarity the offer pays (`Legendary`), `rareToEpic` for a mix; null when the id names none. */
      rarity: string | null
      /** The bundle's size, when the game sells it in two (`small`, `large`). */
      size: "small" | "large" | null
    }
  /** A home screen event's booster, bundle or battle bundle; `event` as in the id (`warp_surge`). */
  | { kind: "hse"; event: string; offer: HseOfferKind }
  /** A seasonal event's own offer, or a Legendary Event's pass. */
  | {
      kind: "season"
      season: string
      edition: string
      offer: SeasonOfferKind
    }
  | { kind: "legendaryEventPass"; number: number }
  /** The Loyalty shop's free gifts and timed offers. */
  | { kind: "loyalty"; offer: LoyaltyOfferKind }
  | { kind: "words"; words: OfferNameWord[] }

type HseOfferKind = "booster" | "bundle" | "playmore"
/** What a seasonal event sells besides its calendar. */
type SeasonOfferKind =
  "pass" | "playmore" | "avatar" | "webstore" | "bundle" | "finalPush"
type LoyaltyOfferKind =
  "free" | "daily" | "weekly" | "monthly" | "oneTime" | "rankUp"

/** What a campaign offer sells. */
export type OfferCampaignKind =
  "heroUnlock" | "pass" | "armaments" | "shards" | "upgrades"

const BATTLE_PASS_ID = /^bp_(\d+)(_ep|_ep_upgrade|_free)?$/
/** A battle pass offer's track, by the id's suffix (none for the premium pass). */
const BATTLE_PASS_TRACKS: Readonly<
  Record<string, Extract<OfferNameParts, { kind: "battlePass" }>["track"]>
> = {
  _ep: "extraPremium",
  _ep_upgrade: "extraPremiumUpgrade",
  _free: "free",
}
/** Progress chests: `leg_event_16_progress_chest_01`, `se_progress_chest_june_2026_week1_3`, … */
const PROGRESS_CHEST_ID =
  /^(?:leg_event_\d+_progress_chest|seasonal_event_[a-z_]+_\d+_progress_chest|crescendo_event_[a-z]_progress_chest|se_progress_chest_[a-z_]+_\d+(?:_week(\d+))?|(hre)_progress_chest_\d+)_(\d+)$/
const SHOP_CHEST_TIERS = [
  "wood",
  "bronze",
  "silver",
  "gold",
  "diamond",
  "mythic",
] as const
type ShopChestTier = (typeof SHOP_CHEST_TIERS)[number]
const SHOP_CHEST_ID = /^chest_([a-z]+)$/
const GOLD_REFILL_ID = /^gold_(\d+)_step(\d+)(?:_v\d+)?$/
const ENERGY_REFILL_ID = /^stamina_(\d+)(?:_\d+)?$/
const QUEST_BUNDLE_ID = /^lhe_adventure_bundle_(\d+)$/
const HRE_ID =
  /^hre(Bundle|EcBonus|EventWeeklyPass)(?:_w(\d+))?(?:_(\d+))?(?:_standard)?$/
const HRE_DAILY_ID = /^hreDaily_([A-Za-z]+)$/
const ADVENT_ID = /^calendar_advent_\d+_day_(\d+)(?:_(.+))?$/
const BLACKSTONE_WEEK_ID = /^calendar_blackstone_week_day_(\d+)(?:_(.+))?$/
const SEASONAL_CALENDAR_ID =
  /^calendar_seasonal_event_([a-z]+)_\d+_day_(\d+)(?:_(.+))?$/
const POWER_LEVEL_ID = /^power_level_(\d+)_(.+)$/
const CAMPAIGN_HERO_UNLOCK_ID =
  /^(?:((?:eventC|c)ampaign\d+)_character_unlock_offer_[A-Z]+|campaign_(eventCampaign\d+)_[A-Za-z]+Unlock)$/
const CAMPAIGN_PASS_ID = /^campaign_(eventCampaign\d+)_pass$/
const CAMPAIGN_ARMAMENTS_ID =
  /^(eventCampaign\d+)_armaments_(rare|epic|legendary|mythic|L|M|CURE)$/
const CAMPAIGN_SHARDS_ID = /^(eventCampaign\d+)_shards_only$/
const CAMPAIGN_UPGRADES_ID =
  /^(eventCampaign\d+)_upgrades_([sm])_(rare|epic|legendary|mythic|fallback)_v\d+$/

/** A rarity as the ids spell it: a word, or the armaments' codes (L, M, and CURE for Rare and Epic items). */
const ID_RARITIES: Readonly<Record<string, string>> = {
  rare: "Rare",
  epic: "Epic",
  legendary: "Legendary",
  mythic: "Mythic",
  L: "Legendary",
  M: "Mythic",
  CURE: "rareToEpic",
}

/** A campaign offer's name parts (see {@link OfferNameParts}), or undefined for another id. */
function campaignNameParts(core: string): OfferNameParts | undefined {
  const campaign = (
    groupId: string | undefined,
    offer: OfferCampaignKind,
    rarity: string | null = null,
    size: "small" | "large" | null = null
  ): OfferNameParts | undefined =>
    groupId === undefined
      ? undefined
      : { kind: "campaign", groupId, offer, rarity, size }
  const unlock = CAMPAIGN_HERO_UNLOCK_ID.exec(core)
  if (unlock) {
    return campaign(unlock[1] ?? unlock[2], "heroUnlock")
  }
  const pass = CAMPAIGN_PASS_ID.exec(core)
  if (pass) return campaign(pass[1], "pass")
  const armaments = CAMPAIGN_ARMAMENTS_ID.exec(core)
  if (armaments) {
    return campaign(
      armaments[1],
      "armaments",
      ID_RARITIES[armaments[2] ?? ""] ?? null
    )
  }
  const shards = CAMPAIGN_SHARDS_ID.exec(core)
  if (shards) return campaign(shards[1], "shards")
  const upgrades = CAMPAIGN_UPGRADES_ID.exec(core)
  if (upgrades) {
    return campaign(
      upgrades[1],
      "upgrades",
      ID_RARITIES[upgrades[3] ?? ""] ?? null,
      upgrades[2] === "s" ? "small" : "large"
    )
  }
  return undefined
}

const HSE_OFFER_ID =
  /^homescreen_event_(.+?)(?:_tier_(?:low|mid|high))?_(booster|bundle|playmore)(?:_v\d+)?$/
const SEASON_OFFER_ID =
  /^seasonal_event_([a-z]+(?:_[a-z]+)*?)_(\d+)_(pass|playmore|avatar_special_offer|webstore_exclusive|special_bundle|final_push)(?:_|$)/
const SEASON_OFFERS: Readonly<Record<string, SeasonOfferKind>> = {
  pass: "pass",
  playmore: "playmore",
  avatar_special_offer: "avatar",
  webstore_exclusive: "webstore",
  special_bundle: "bundle",
  final_push: "finalPush",
}
const LEGENDARY_EVENT_PASS_ID = /^legendary_event_pass_(\d+)$/
const LOYALTY_ID =
  /^loyalty_program_(free_recurring|daily|weekly|monthly|one_time|rankUp)/
const LOYALTY_OFFERS: Readonly<Record<string, LoyaltyOfferKind>> = {
  free_recurring: "free",
  daily: "daily",
  weekly: "weekly",
  monthly: "monthly",
  one_time: "oneTime",
  rankUp: "rankUp",
}

/** The name parts of an event's own offers (HSE, season, Legendary Event, Loyalty shop). */
function eventOfferNameParts(core: string): OfferNameParts | undefined {
  const hse = HSE_OFFER_ID.exec(core)
  if (hse?.[1] !== undefined && hse[2] !== undefined)
    return { kind: "hse", event: hse[1], offer: hse[2] as HseOfferKind }
  const season = SEASON_OFFER_ID.exec(core)
  const seasonOffer = SEASON_OFFERS[season?.[3] ?? ""]
  if (season?.[1] !== undefined && season[2] !== undefined && seasonOffer)
    return {
      kind: "season",
      season: season[1],
      edition: season[2],
      offer: seasonOffer,
    }
  const pass = LEGENDARY_EVENT_PASS_ID.exec(core)
  if (pass) return { kind: "legendaryEventPass", number: Number(pass[1]) }
  const loyalty = LOYALTY_OFFERS[LOYALTY_ID.exec(core)?.[1] ?? ""]
  return loyalty ? { kind: "loyalty", offer: loyalty } : undefined
}

const HRE_OFFERS = {
  Bundle: "bundle",
  EcBonus: "ecBonus",
  EventWeeklyPass: "weeklyPass",
} as const

const optionalNumber = (text: string | undefined) =>
  text === undefined ? null : Number(text)

/** A shop product's name parts (progress chest, shop chest, refill step), or undefined for another id. */
function shopNameParts(core: string): OfferNameParts | undefined {
  const chest = PROGRESS_CHEST_ID.exec(core)
  if (chest) {
    return {
      kind: "progressChest",
      number: Number(chest[3]),
      week: optionalNumber(chest[1]),
      crate: chest[2] !== undefined,
    }
  }
  const shopChest = SHOP_CHEST_TIERS.find(
    (tier) => tier === SHOP_CHEST_ID.exec(core)?.[1]
  )
  if (shopChest) return { kind: "shopChest", tier: shopChest }
  const gold = GOLD_REFILL_ID.exec(core)
  if (gold) {
    return {
      kind: "refill",
      resource: "gold",
      pack: Number(gold[1]),
      step: Number(gold[2]),
    }
  }
  const energy = ENERGY_REFILL_ID.exec(core)
  if (energy) {
    return {
      kind: "refill",
      resource: "energy",
      pack: 1,
      step: Number(energy[1]) + 1,
    }
  }
  return undefined
}

/** The id without its prefix and size. */
const offerIdCore = (id: string) =>
  id.replace(/^(?:realMoneyProduct|product)_/, "").replace(SIZE_SUFFIX, "")

/** An event chest's place in its event's chain: chests open in order, a week's own from 1. */
export type ChestStep = {
  week: number
  number: number
  /** The game calls the Hero Release Event's chests crates. */
  crate: boolean
}

/**
 * The place in its chain of an event's progress chest, bought with the currency the event pays; null
 * for any other offer. A player earns that currency by playing, so these are rewards of the event
 * more than offers to judge.
 */
export function eventChestStep(
  offer: Pick<LibraryOffer, "id">
): ChestStep | null {
  const parts = shopNameParts(offerIdCore(offer.id))
  return parts?.kind === "progressChest"
    ? { week: parts.week ?? 1, number: parts.number, crate: parts.crate }
    : null
}

/** What the offer's name is built from (see {@link OfferNameParts}); `isUnit` tells unit ids apart. */
export function offerNameParts(
  id: string,
  isUnit: (word: string) => boolean = () => false
): OfferNameParts {
  const core = offerIdCore(id)
  const pass = BATTLE_PASS_ID.exec(core)
  if (pass) {
    const track = BATTLE_PASS_TRACKS[pass[2] ?? ""] ?? "premium"
    return { kind: "battlePass", number: Number(pass[1]), track }
  }
  const shop = shopNameParts(core)
  if (shop) return shop
  const quest = QUEST_BUNDLE_ID.exec(core)
  if (quest) return { kind: "questBundle", number: Number(quest[1]) }
  const hre = HRE_ID.exec(core)
  if (hre) {
    const offer = HRE_OFFERS[hre[1] as keyof typeof HRE_OFFERS]
    return {
      kind: "hre",
      offer,
      week: optionalNumber(hre[2]),
      number: optionalNumber(hre[3]),
    }
  }
  const daily = HRE_DAILY_ID.exec(core)
  const variant = HRE_DAILY_VARIANTS.find((known) => known === daily?.[1])
  if (variant) return { kind: "hreDaily", variant }
  const calendar = ADVENT_ID.exec(core) ?? BLACKSTONE_WEEK_ID.exec(core)
  if (calendar) {
    return {
      kind: "calendar",
      season: core.startsWith("calendar_advent") ? "advent" : "blackstoneWeek",
      day: Number(calendar[1]),
      variant: (calendar[2] ?? "").replaceAll("_", " "),
    }
  }
  const seasonal = SEASONAL_CALENDAR_ID.exec(core)
  if (seasonal?.[1] !== undefined) {
    return {
      kind: "calendar",
      season: seasonal[1],
      day: Number(seasonal[2]),
      variant: (seasonal[3] ?? "").replaceAll("_", " "),
    }
  }
  const power = POWER_LEVEL_ID.exec(core)
  if (power?.[2] !== undefined) {
    return {
      kind: "powerLevel",
      level: Number(power[1]),
      variant: power[2].replaceAll("_", " "),
    }
  }
  return (
    campaignNameParts(core) ??
    eventOfferNameParts(core) ?? {
      kind: "words",
      words: offerIdWords(core, isUnit),
    }
  )
}

/** The id's words: camelCase and underscores split, `w2` read as "week 2", unit ids kept whole. */
function offerIdWords(
  core: string,
  isUnit: (word: string) => boolean
): OfferNameWord[] {
  return core.split("_").flatMap((part): OfferNameWord[] => {
    if (isUnit(part)) return [{ unit: part }]
    const week = /^w(\d+)$/.exec(part)
    if (week) return [{ text: `week ${week[1]}` }]
    return part
      .replaceAll(/([a-z0-9])([A-Z])/g, "$1 $2")
      .split(" ")
      .filter((word) => word !== "")
      .map((word) => {
        const known = ID_WORDS[word.toLowerCase()]
        if (known) return { text: known }
        return { text: /^[A-Z0-9]+$/.test(word) ? word : word.toLowerCase() }
      })
  })
}
