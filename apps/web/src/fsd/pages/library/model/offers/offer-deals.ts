import { firstDifference } from "@/shared/lib"

import {
  eventChestStep,
  isFreeOffer,
  offerDealId,
  offerMultiple,
  offerPriceUsd,
} from "./library-offers"
import type {
  LibraryOffer,
  LibraryOfferReward,
  LibraryOffersQuery,
  LibraryOfferSort,
  OfferPrice,
} from "./library-offers"
import { offerEvent } from "./offer-events"
import type { ForYouOffer } from "./offer-for-you"
import { paysRewardKind, paysUnit } from "./offer-reward-kinds"

/**
 * One deal of the game's shop with every size of it: the game shows each player one size, by what
 * they spend, so the sizes are one row. A deal sold in one size has just that one.
 */
export type OfferDeal = {
  /** What the sizes' ids share ({@link offerDealId}). */
  id: string
  /** The cheapest size: what the deal is named, categorised and dated by. */
  offer: LibraryOffer
  /** Every size, cheapest first. */
  sizes: readonly LibraryOffer[]
}

/** The offers as deals, in the order of each deal's first offer. */
export function offerDeals(offers: readonly LibraryOffer[]): OfferDeal[] {
  const byDeal = new Map<string, [LibraryOffer, ...LibraryOffer[]]>()
  for (const offer of offers) {
    const id = offerDealId(offer.id)
    const sizes = byDeal.get(id)
    if (sizes) sizes.push(offer)
    else byDeal.set(id, [offer])
  }
  return [...byDeal].map(([id, found]) => {
    const [first, ...rest] = found
    const sizes = [first, ...rest].toSorted((a, b) =>
      firstDifference(
        offerPriceUsd(a) - offerPriceUsd(b),
        a.valueBs - b.valueBs,
        a.id.localeCompare(b.id)
      )
    )
    return { id, offer: sizes[0] ?? first, sizes }
  })
}

/** The player's own values by offer id (For you prices); undefined for list prices. */
export type ForYouValues = ReadonlyMap<string, ForYouOffer> | undefined

/** An offer's value beside its price. */
export type OfferValue =
  /** An event's chest, bought with currency the event pays: not judged ({@link eventChestStep}). */
  | { state: "eventChest"; valueBs: number }
  /** It costs nothing. */
  | { state: "free"; valueBs: number }
  /** None of its rewards has a price, or what it costs has none. */
  | { state: "unvalued" }
  | {
      state: "valued"
      valueBs: number
      multiple: number
      /** Some rewards have no price, so the offer is worth at least this. */
      atLeast: boolean
    }

/** The offer's value at list prices, or the player's own (`mine`). */
export function offerValue(
  offer: Pick<LibraryOffer, "id" | "rewards" | "valueBs"> & OfferPrice,
  mine?: ForYouOffer
): OfferValue {
  const valueBs = mine?.valueBs ?? offer.valueBs
  if (eventChestStep(offer) !== null) return { state: "eventChest", valueBs }
  if (isFreeOffer(offer)) return { state: "free", valueBs }
  const priced = mine
    ? mine.rewards.map((reward) => reward.valueBs !== null)
    : offer.rewards.map((reward) => reward.bs !== null)
  const multiple = offerMultiple({ ...offer, valueBs })
  if (multiple === null || !priced.includes(true)) return { state: "unvalued" }
  return {
    state: "valued",
    valueBs,
    multiple,
    atLeast: priced.includes(false),
  }
}

/** At or above this many times its price an offer is great; from 1 it is fair. */
export const GREAT_MULTIPLE = 2

export type OfferVerdict = "great" | "fair" | "poor"

/**
 * Whether the offer is worth its price: great from {@link GREAT_MULTIPLE}×, fair from 1×, else poor.
 * Null with nothing to judge by, and for a value that leaves rewards out unless it is great without
 * them.
 */
export function offerVerdict(value: OfferValue): OfferVerdict | null {
  if (value.state !== "valued") return null
  // Judged as shown, with one decimal: "2.0×" is never only fair.
  const shown = Math.round(value.multiple * 10) / 10
  if (shown >= GREAT_MULTIPLE) return "great"
  if (value.atLeast) return null
  return shown >= 1 ? "fair" : "poor"
}

/** A deal's value over its sizes. */
export type DealValue =
  | { state: "eventChest" }
  | { state: "free" }
  | { state: "unvalued" }
  | {
      state: "valued"
      /** The worst and the best size's multiple (the same for one size). */
      worst: number
      best: number
      atLeast: boolean
      /** The verdict its valued sizes agree on, `mixed` when they don't, null when there is none. */
      verdict: OfferVerdict | "mixed" | null
    }

export function dealValue(deal: OfferDeal, forYou?: ForYouValues): DealValue {
  const values = deal.sizes.map((size) =>
    offerValue(size, forYou?.get(size.id))
  )
  if (values.every((value) => value.state === "eventChest"))
    return { state: "eventChest" }
  if (values.every((value) => value.state === "free")) return { state: "free" }
  const valued = values.filter((value) => value.state === "valued")
  if (valued.length === 0) return { state: "unvalued" }
  const multiples = valued.map((value) => value.multiple)
  const verdicts = new Set(valued.map(offerVerdict))
  const [verdict = null] = verdicts
  return {
    state: "valued",
    worst: Math.min(...multiples),
    best: Math.max(...multiples),
    atLeast: valued.some((value) => value.atLeast),
    verdict: verdicts.size > 1 ? "mixed" : verdict,
  }
}

/** A reward of a deal: its amounts from the smallest size that pays it to the largest. */
export type DealReward = Pick<LibraryOfferReward, "type" | "min" | "max">

/** An event's points are one reward per tier of the player ("…_tier_low"), so per size of a deal. */
const EVENT_POINTS = /^(tieredRewardPoints|draft_HSE)_/

/** What the deal pays over its sizes, most valuable first; rewards with no price last. */
export function dealRewards(deal: OfferDeal): DealReward[] {
  const byType = new Map<string, DealReward & { valueBs: number }>()
  for (const size of deal.sizes) {
    const ofSize = new Map<string, DealReward & { valueBs: number }>()
    // Two lines can pay the same reward (a pass's two tracks): one amount in the row.
    for (const { type, min, max, bs } of size.rewards) {
      const key = EVENT_POINTS.exec(type)?.[1] ?? type
      const known = ofSize.get(key)
      ofSize.set(key, {
        type,
        min: (known?.min ?? 0) + min,
        max: (known?.max ?? 0) + max,
        valueBs:
          Math.max(known?.valueBs ?? 0, 0) +
          (bs === null ? -1 : (bs * (min + max)) / 2),
      })
    }
    for (const [key, reward] of ofSize) {
      const known = byType.get(key)
      byType.set(key, {
        type: known?.type ?? reward.type,
        min: Math.min(known?.min ?? reward.min, reward.min),
        max: Math.max(known?.max ?? reward.max, reward.max),
        valueBs: Math.max(known?.valueBs ?? reward.valueBs, reward.valueBs),
      })
    }
  }
  return [...byType.values()]
    .toSorted((a, b) => b.valueBs - a.valueBs)
    .map(({ type, min, max }) => ({ type, min, max }))
}

/**
 * What an event's chest pays, in one order for the whole chain: the game lists its small rewards
 * (gold) first, so the last comes first here.
 */
export function chestRewards(deal: OfferDeal): DealReward[] {
  const types = deal.offer.rewards.map((reward) => reward.type)
  return dealRewards(deal).toSorted(
    (a, b) => types.lastIndexOf(b.type) - types.lastIndexOf(a.type)
  )
}

/** The deal's value in days of the player's daily energy, over its sizes; null at list prices. */
export function dealDays(
  deal: OfferDeal,
  forYou: ForYouValues
): { min: number; max: number } | null {
  const days = deal.sizes.flatMap((size) => forYou?.get(size.id)?.days ?? [])
  return days.length === 0
    ? null
    : { min: Math.min(...days), max: Math.max(...days) }
}

/** The deal's rewards that unlock a hero the player has. */
export const ownedRewards = (
  deal: OfferDeal,
  forYou: ForYouValues
): ReadonlySet<string> =>
  new Set(
    deal.sizes.flatMap((size) =>
      (forYou?.get(size.id)?.rewards ?? []).flatMap(({ basis, reward }) =>
        basis === "owned" ? [reward.type] : []
      )
    )
  )

/** True when the offer is bought with money or Blackstone, not another shop's currency. */
const boughtWithMoneyOrBlackstone = (offer: OfferPrice) =>
  !isFreeOffer(offer) && (offer.cost == null || offer.cost.type === "gems")

/**
 * The best multiple among the deals bought with money or Blackstone ("up to 6.6×"): those bought with
 * a currency the player can't buy don't count. Null when none has one.
 */
export function bestMultiple(
  deals: readonly OfferDeal[],
  forYou?: ForYouValues
): number | null {
  const multiples = deals.flatMap((deal) =>
    deal.sizes.flatMap((size) => {
      const value = offerValue(size, forYou?.get(size.id))
      return value.state === "valued" && boughtWithMoneyOrBlackstone(size)
        ? [value.multiple]
        : []
    })
  )
  return multiples.length === 0 ? null : Math.max(...multiples)
}

/** What the sort orders a deal by: its best size; null (last) with nothing to compare. */
export function dealSortKey(
  deal: OfferDeal,
  sort: LibraryOfferSort,
  forYou?: ForYouValues
): number | null {
  const keys = deal.sizes.flatMap((size) => {
    if (sort === "price") return [offerPriceUsd(size)]
    const mine = forYou?.get(size.id)
    if (sort === "value") return [mine?.valueBs ?? size.valueBs]
    const value = offerValue(size, mine)
    return value.state === "valued" ? [value.multiple] : []
  })
  return keys.length === 0 ? null : Math.max(...keys)
}

/** Highest first; one with no key (a free offer's multiple) last. */
export function compareKeys(a: number | null, b: number | null): number {
  if (a === null || b === null)
    return (a === null ? 1 : 0) - (b === null ? 1 : 0)
  return b - a
}

/** The query's filters and search: what decides which deals are listed, not their order or values. */
export type OfferDealFilters = Pick<
  LibraryOffersQuery,
  "q" | "category" | "event" | "unit" | "reward"
>

/**
 * The deals the query keeps, in the dataset's order: a deal stays when one of its sizes matches. The
 * search matches a size's name, id, category, event and its rewards' types and labels; the unit filter
 * keeps deals that pay the unit's shards or unlock it, the reward filter deals that pay a reward of
 * its kind.
 */
export function filterOfferDeals(
  deals: readonly OfferDeal[],
  query: OfferDealFilters,
  searchText: (offer: LibraryOffer) => string,
  locale: string
): OfferDeal[] {
  const search = query.q.trim().toLocaleLowerCase(locale)
  const keeps = (offer: LibraryOffer) =>
    (query.category === "" || offer.category === query.category) &&
    (query.event === "" ||
      (offerEvent(offer)?.kind ?? "none") === query.event) &&
    (query.unit === "" || paysUnit(offer.rewards, query.unit)) &&
    (query.reward === "" || paysRewardKind(offer.rewards, query.reward)) &&
    (search === "" ||
      searchText(offer).toLocaleLowerCase(locale).includes(search))
  return deals.filter((deal) => deal.sizes.some(keeps))
}

/** The deals in the sort's order (ties by id), at list prices or the player's own. */
export function sortOfferDeals(
  deals: readonly OfferDeal[],
  sort: LibraryOfferSort,
  forYou?: ForYouValues
): OfferDeal[] {
  const keys = new Map(
    deals.map((deal) => [deal.id, dealSortKey(deal, sort, forYou)])
  )
  return deals.toSorted((a, b) =>
    firstDifference(
      compareKeys(keys.get(a.id) ?? null, keys.get(b.id) ?? null),
      a.id.localeCompare(b.id)
    )
  )
}

const repeated = (labels: readonly string[], label: string) =>
  labels.filter((other) => other === label).length > 1

/**
 * A label for each size of a deal: its price, with its value (then a number) where two sizes cost the
 * same.
 */
export function sizeLabels(
  sizes: readonly LibraryOffer[],
  {
    price,
    priceAndValue,
    numbered,
  }: {
    price: (offer: LibraryOffer) => string
    priceAndValue: (offer: LibraryOffer) => string
    numbered: (label: string, number: number) => string
  }
): string[] {
  const prices = sizes.map(price)
  const labels = sizes.map((size, index) =>
    repeated(prices, prices[index] ?? "")
      ? priceAndValue(size)
      : (prices[index] ?? "")
  )
  return labels.map((label, index) =>
    repeated(labels, label)
      ? numbered(
          label,
          labels.slice(0, index + 1).filter((other) => other === label).length
        )
      : label
  )
}
