import { z } from "zod"

import { battleEnemyLineupSchema } from "./battle-boards"
import { eventShopRewardRangeSchema } from "./event-shops"
import { Rarity } from "@workspace/game-domain"
import {
  factionIdSchema,
  unitIdSchema,
  upgradeIdSchema,
} from "@workspace/game-domain/schemas"

// One Quest Event (quest-events dataset), keyed by its featured hero. The server flattens V1's tiers
// into 17 `battles` in play order, each with its tier, position in the tier and deploy slots.
// `enemies` are grouped by (id, ladderIndex) with a `count`; board power-ups (loot-object NPCs) are
// served among them. `power` is the in-game battle power, null where it was not recorded.
// An objective's `target` is always a string (`MaxHits` 3 → "3"), null for types without one.
const questEnemySchema = z.looseObject({
  id: z.string(),
  ladderIndex: z.number().int(),
  count: z.number().int().positive(),
})

const questObjectiveSchema = z.looseObject({
  type: z.string(),
  target: z.string().nullish(),
  score: z.number().int(),
})

const questBattleSchema = z.looseObject({
  number: z.number().int(),
  tier: z.enum(Rarity),
  tierPosition: z.number().int(),
  deploySlots: z.number().int().positive(),
  boardId: z.string(),
  spawnPointsSet: z.number().int(),
  lightningVictoryTurns: z.number().int(),
  power: z.number().int().nullish(),
  enemies: z.array(questEnemySchema),
  enemyLineup: battleEnemyLineupSchema,
  objectives: z.array(questObjectiveSchema),
  loot: z.looseObject({
    upgradeId: upgradeIdSchema,
    chanceNumerator: z.number().int(),
    chanceDenominator: z.number().int().positive(),
  }),
})

export const questEventSchema = z.looseObject({
  featuredCharacterId: unitIdSchema,
  allowedFactionIds: z.array(factionIdSchema),
  enemyFactionIds: z.array(factionIdSchema),
  battles: z.array(questBattleSchema),
  // The quest's token bank (the game's stamina): at most `max`, regaining `regenAmount` every
  // `regenSeconds` while below it; `refillGemsCost` is the gem price of a refill.
  tokens: z.looseObject({
    max: z.number().int().positive(),
    regenSeconds: z.number().int().positive(),
    regenAmount: z.number().int().positive(),
    refillGemsCost: z.number().int().nonnegative(),
  }),
  // How a battle scores, as the game ships it: `pointsPerStar` for each medal won and at most
  // `maxPointsForLightningVictory` for a Lightning Victory.
  scorePoints: z.looseObject({
    pointsPerStar: z.number().int().positive(),
    maxPointsForLightningVictory: z.number().int().nonnegative(),
  }),
  // The real-money Quest Bundle: US price in cents, the rewards paid on purchase (raw reward ids:
  // alliance orbs, summoning tokens, quest tokens `stamina_lhe`, raid tickets) and the featured hero's
  // extra shards per medal paid at the end of the quest. Null when the datamine has no product.
  bundle: z
    .looseObject({
      priceCents: z.number().int().nonnegative(),
      rewards: z.array(eventShopRewardRangeSchema),
      shardsPerMedal: z.number().int().nonnegative(),
    })
    .nullish(),
})

// The 17-crate reward track shared by every quest (quest-crates dataset), keyed by `number`.
// A reward's amount is the range `min`..`max`; `maxRarity` marks a random badge across a rarity range
// (Common to Uncommon). Badges and orbs are for the featured hero's alliance, which the client resolves.
const questCrateRewardTypes = [
  "Coins",
  "RaidTicket",
  "XpBook",
  "AbilityBadge",
  "AscensionOrb",
] as const

export const questCrateSchema = z.looseObject({
  number: z.number().int(),
  points: z.number().int(),
  rewards: z.array(
    z.looseObject({
      type: z.enum(questCrateRewardTypes),
      min: z.number().int(),
      max: z.number().int(),
      rarity: z.enum(Rarity).nullish(),
      maxRarity: z.enum(Rarity).nullish(),
    })
  ),
})
