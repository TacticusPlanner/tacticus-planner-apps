import type { OfferStorageModel } from "@workspace/game-catalog"

import { firstDifference, readOneOf, writeUrlQuery } from "@/shared/lib"

/** A served offer, as the Offers page reads it. */
export type LibraryOffer = OfferStorageModel
export type LibraryOfferReward = LibraryOffer["rewards"][number]

/**
 * Blackstone per US dollar: the $19.99 Blackstone pack's rate (2,600 BS). Larger packs pay more per
 * dollar, so this is the conservative rate a player gets for a typical purchase.
 */
export const BLACKSTONE_PER_USD = 130

/** Offers shown before "Show more"; each press shows this many more. */
export const LIBRARY_OFFERS_PAGE_SIZE = 50

export const LIBRARY_OFFER_SORTS = ["multiple", "value", "price"] as const
export type LibraryOfferSort = (typeof LIBRARY_OFFER_SORTS)[number]

/** The Offers list's search, category, sort and open offer, carried in the URL. */
export type LibraryOffersQuery = {
  q: string
  /** The category to keep; "" for every category. */
  category: string
  sort: LibraryOfferSort
  /** The offer whose details are open; "" when none. */
  offer: string
}

export const DEFAULT_LIBRARY_OFFERS_QUERY: LibraryOffersQuery = {
  q: "",
  category: "",
  sort: "multiple",
  offer: "",
}

export const CLEARED_LIBRARY_OFFER_FILTERS: Partial<LibraryOffersQuery> = {
  q: "",
  category: "",
}

export function readLibraryOffersQuery(
  params: URLSearchParams
): LibraryOffersQuery {
  return {
    q: params.get("q") ?? "",
    category: params.get("category") ?? "",
    sort: readOneOf(params.get("sort"), LIBRARY_OFFER_SORTS, "multiple"),
    offer: params.get("offer") ?? "",
  }
}

export const writeLibraryOffersQuery = (
  params: URLSearchParams,
  patch: Partial<LibraryOffersQuery>
): URLSearchParams => writeUrlQuery(params, patch, DEFAULT_LIBRARY_OFFERS_QUERY)

export const libraryOffersQueryNarrows = (query: LibraryOffersQuery) =>
  query.q.trim() !== "" || query.category !== ""

/** What the offer is worth in US dollars at {@link BLACKSTONE_PER_USD}. */
export const offerWorthUsd = (offer: Pick<LibraryOffer, "valueBs">) =>
  offer.valueBs / BLACKSTONE_PER_USD

/** Worth over price (2 = worth twice what it costs); null for a free offer. */
export function offerMultiple(
  offer: Pick<LibraryOffer, "valueBs" | "priceUsdCents">
): number | null {
  if (offer.priceUsdCents <= 0) return null
  return offerWorthUsd(offer) / (offer.priceUsdCents / 100)
}

/** True when the reward has no Blackstone price, so the offer's value leaves it out. */
export const isUnpricedReward = (reward: LibraryOfferReward) =>
  reward.bs === null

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

/** The categories the offers use, by name. */
export function offerCategories(
  offers: readonly LibraryOffer[],
  locale: string
): string[] {
  return [...new Set(offers.map((offer) => offer.category))].toSorted((a, b) =>
    a.localeCompare(b, locale)
  )
}

const SORT_KEYS: Record<
  LibraryOfferSort,
  (offer: LibraryOffer) => number | null
> = {
  multiple: offerMultiple,
  value: (offer) => offer.valueBs,
  price: (offer) => offer.priceUsdCents,
}

/** Highest first; an offer with no key (a free offer's multiple) last. */
function compareKeys(a: number | null, b: number | null): number {
  if (a === null || b === null)
    return (a === null ? 1 : 0) - (b === null ? 1 : 0)
  return b - a
}

/**
 * The offers the query keeps, in its sort order (ties by id). The search matches the offer's name,
 * id, category and its rewards' types and labels.
 */
export function filterLibraryOffers(
  offers: readonly LibraryOffer[],
  query: LibraryOffersQuery,
  searchText: (offer: LibraryOffer) => string,
  locale: string
): LibraryOffer[] {
  const search = query.q.trim().toLocaleLowerCase(locale)
  const key = SORT_KEYS[query.sort]
  return offers
    .filter(
      (offer) =>
        (query.category === "" || offer.category === query.category) &&
        (search === "" ||
          searchText(offer).toLocaleLowerCase(locale).includes(search))
    )
    .toSorted((a, b) =>
      firstDifference(compareKeys(key(a), key(b)), a.id.localeCompare(b.id))
    )
}

// ---- names ---------------------------------------------------------------------------------------

/** The spend tiers the game targets an offer at, from the id's last part. */
const SPEND_TIERS = ["LD", "MD", "HD", "SHD"] as const
export type OfferSpendTier = (typeof SPEND_TIERS)[number]

/** The spend tier an offer is aimed at (low, mid, high, top spenders), when its id names one. */
export function offerSpendTier(id: string): OfferSpendTier | undefined {
  const last = id.split("_").at(-1)
  return SPEND_TIERS.find((tier) => tier === last)
}

/** Id parts the game uses that read as words once split. */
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

/**
 * A readable name from an offer's id, as the game has no names for its offers in the data:
 * prefixes and the spend tier dropped, camelCase and underscores split, `w2` read as "week 2"
 * ("realMoneyProduct_hreBundle_w2_47_SHD" → "HRE bundle week 2 47").
 */
export function offerName(id: string): string {
  const parts = id
    .replace(/^(?:realMoneyProduct|product)_/, "")
    .split("_")
    .filter(
      (part, index, all) => index !== all.length - 1 || !offerSpendTier(part)
    )
  const words = parts
    .flatMap((part) => {
      const week = /^w(\d+)$/.exec(part)
      if (week) return [`week ${week[1]}`]
      return part
        .replaceAll(/([a-z0-9])([A-Z])/g, "$1 $2")
        .split(" ")
        .map((word) => {
          const known = ID_WORDS[word.toLowerCase()]
          if (known) return known
          return /^[A-Z0-9]+$/.test(word) ? word : word.toLowerCase()
        })
    })
    .filter((word) => word !== "")
  const text = words.join(" ")
  return text.charAt(0).toUpperCase() + text.slice(1)
}
