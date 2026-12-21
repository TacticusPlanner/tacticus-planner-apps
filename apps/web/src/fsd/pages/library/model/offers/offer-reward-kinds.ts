import type { LibraryOfferReward } from "./library-offers"

/** The kinds of reward the Reward filter keeps. */
export const OFFER_REWARD_KINDS = [
  "orbs",
  "upgrades",
  "items",
  "abilityBadges",
  "mowComponents",
] as const
export type OfferRewardKind = (typeof OFFER_REWARD_KINDS)[number]

/**
 * Reward types by kind, as the game names them: hero ascension orbs (by alliance, by rarity, draft
 * picks and random rolls), upgrade materials (faction upgrades, `upg*` materials, random upgrade
 * pools and the battle pass upgrade chests), items (equipment `I_`, relics `R_`, item packs and the
 * forge badges that ascend them), ability badges, and MoW components (alliance tokens, draft picks
 * and MoW ammo).
 */
const KIND_PATTERNS: readonly (readonly [OfferRewardKind, RegExp])[] = [
  ["orbs", /^(?:draft_)?(?:hero)?[aA]scensionOrbs?|^orbs[A-Z]/],
  [
    "upgrades",
    /^(?:dropTable)?Upgrades[A-Z]|^upg(?:Arm|Dmg|Hp)|^upgrades[A-Z]|^chest_bp_upgrades_/,
  ],
  ["items", /^[IR]_|^items[A-Z]|^itemAscensionResource_/],
  ["abilityBadges", /^(?:draft_)?abilityTokens?[A-Z]/],
  [
    "mowComponents",
    /^(?:draft_)?machinesOfWarTokens?|^machinesOfWarAmmo$|^mowComponent_/,
  ],
]

/** The kind of a reward type, or null when it is none the Reward filter names. */
export function offerRewardKind(type: string): OfferRewardKind | null {
  return KIND_PATTERNS.find(([, pattern]) => pattern.test(type))?.[0] ?? null
}

/** The unit whose shards (`shards_`, `mythicShards_`) or unlock (`hero_`) the reward pays, if any. */
export function offerRewardUnit(type: string): string | undefined {
  return /^(?:shards|mythicShards|hero)_(.+)$/.exec(type)?.[1]
}

/** True when one of the rewards is of the kind. */
export const paysRewardKind = (
  rewards: readonly Pick<LibraryOfferReward, "type">[],
  kind: OfferRewardKind
) => rewards.some((reward) => offerRewardKind(reward.type) === kind)

/** True when one of the rewards pays the unit's shards or unlocks it. */
export const paysUnit = (
  rewards: readonly Pick<LibraryOfferReward, "type">[],
  unit: string
) => rewards.some((reward) => offerRewardUnit(reward.type) === unit)
