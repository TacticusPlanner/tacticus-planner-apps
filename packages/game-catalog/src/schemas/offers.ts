import { z } from "zod"

// Mirrors the API's served offer (TacticusPlanner.GameCatalog `GameCatalogOffer`): one record per
// real-money product of the datamine, its rewards priced in Blackstone per unit by the API's curated
// rules, chest contents and drop-table expected values.

/** Where an offer reward's Blackstone price comes from. */
export const offerPriceBasisSchema = z.enum([
  "market",
  "projected",
  "currency",
  "chest",
  "dropTable",
  "unpriced",
  "unknown",
])

/** The event an offer belongs to, read from its id. */
export const offerEventKindSchema = z.enum([
  "heroReleaseEvent",
  "questEvent",
  "battlePass",
])

const amountSchema = z.number().int().nonnegative()

export const offerRewardSchema = z.looseObject({
  type: z.string().min(1),
  min: amountSchema,
  max: amountSchema,
  // Blackstone per unit; null when the basis is `unpriced` or `unknown`.
  bs: z.number().nonnegative().nullable(),
  // A basis this client does not know yet reads as `unknown`, so a newer API never fails the sync.
  basis: offerPriceBasisSchema.catch("unknown"),
  // The bonus this reward was expanded from (`lhe_bundle_bonus`, `battlePassPremium`, ...).
  via: z.string().min(1).nullable(),
})

export const offerSchema = z.looseObject({
  id: z.string().min(1),
  category: z.string().min(1),
  priceUsdCents: amountSchema,
  eventKind: offerEventKindSchema.nullable().catch(null),
  eventNumber: z.number().int().nullable(),
  eventWeek: z.number().int().nullable(),
  rewards: z.array(offerRewardSchema),
  // The sum of priced rewards at the midpoint of their amount, in Blackstone.
  valueBs: z.number().nonnegative(),
})

export type OfferPriceBasis = z.infer<typeof offerPriceBasisSchema>
export type OfferEventKind = z.infer<typeof offerEventKindSchema>
export type OfferReward = z.infer<typeof offerRewardSchema>
