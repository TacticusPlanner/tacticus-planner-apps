import { z } from "zod"

const countSchema = z.number().int().nonnegative()

// One task of a mission: the game's task name, its target and its parameters (a faction trait, a
// game mode, a damage profile, a faction or a hero id, by the game's parameter name), and its loca
// key, which names the task's in-game hint (`MissionQuickLinks/TaskDetails_<locaKey>`). The API
// serves the key from tacticus-planner-api#241 on; until then it is absent.
const hreMissionTaskSchema = z.looseObject({
  name: z.string(),
  target: z.number().int().positive(),
  parameters: z.record(z.string(), z.string()),
  locaKey: z.string().nullish(),
})

// One mission of the chain, in chain order (`index` from 1); the last one is the Bonus mission.
const hreMissionSchema = z.looseObject({
  index: z.number().int().positive(),
  id: z.string(),
  bonus: z.boolean(),
  currency: countSchema,
  rewards: z.array(z.string()),
  tasks: z.array(hreMissionTaskSchema).length(2),
})

// A leaderboard position bracket starts at `position` (0 is first place) and runs to the next one.
const hrePhaseChestSchema = z.looseObject({
  position: countSchema,
  chestId: z.string(),
  currency: countSchema,
  shards: countSchema,
})

const hreLeaderboardSchema = z.looseObject({
  id: z.string(),
  dailyRewards: z.array(
    z.looseObject({ position: countSchema, currency: countSchema })
  ),
  // The phase chests in phase order; the last phase has no end offset (it ends with the event).
  phases: z.array(
    z.looseObject({
      endOffsetDays: z.number().int().nullable(),
      tiers: z.array(hrePhaseChestSchema),
    })
  ),
})

// One chest of the event's chest shop, in shop order: its event currency cost, shard range and
// every reward as the game's "type[:amount]" strings (served from game update 1.45 on).
const hreChestSchema = z.looseObject({
  chestId: z.string(),
  cost: z.number().int().positive(),
  minShards: countSchema,
  maxShards: countSchema,
  rewards: z.array(z.string()).default([]),
})

// A mission of a 1.45 chain: the mission shape with any number of tasks and no bonus mission.
const hreChainMissionSchema = hreMissionSchema.extend({
  tasks: z.array(hreMissionTaskSchema).min(1),
})

// One mission chain of a 1.45 event (`free_chain_1`, `bonus_chain`, `premium_chain_week1`, ...): its
// quest group and category, whether the event pass unlocks it, and its missions in order.
const hreChainSchema = z.looseObject({
  id: z.string(),
  group: z.string(),
  category: z.string(),
  premium: z.boolean(),
  missions: z.array(hreChainMissionSchema),
})

// The event currency the Battle Pass pays during a 1.45 event: per daily difficulty and per weekly
// premium mission.
const hreBattlePassSchema = z.looseObject({
  dailyCurrency: z.array(countSchema),
  weeklyPremiumCurrency: countSchema,
})

// The "Oh So Close" offer's blackstone price for the shards still missing: `base` plus `multiplier` per
// shard, for the unlock and for each later step. Optional parts, as older rows may lack them.
const hreOhSoClosePriceSchema = z.looseObject({
  base: countSchema,
  multiplier: countSchema,
})

// How campaign battles score event points: per energy, per skull of difficulty, more per skull for a
// Lightning Victory, and a point per enemy power limit reached. Optional parts, as older rows may
// lack them.
const hreScorePointsSchema = z.looseObject({
  campaignScorePointsStaminaMultiplier: countSchema.optional(),
  campaignScorePointsDifficultyMultiplier: countSchema.optional(),
  campaignScorePointsLightningVictoryDifficultyMultiplier:
    countSchema.optional(),
  scorePointsEnemyPowerTable: z.array(countSchema).optional(),
  // The points of one Guild Raid battle by the boss's rarity, one per battle-end tier (lowest first).
  guildBossScorePointsDamageTableByRarity: z
    .record(z.string(), z.array(countSchema))
    .optional(),
})

// One Hero Release Event as the game defines it (`hre` dataset): its unlockable hero and featured
// faction, the points milestones (event currency each), the mission chain, the leaderboard's daily
// currency and phase chests, the chest shop and the Oh So Close offer pricing.
export const hreSchema = z.looseObject({
  id: z.string(),
  heroId: z.string(),
  baseRarity: z.string(),
  maxRarity: z.string(),
  featuredFaction: z.string(),
  gameModes: z.array(z.string()),
  scorePoints: hreScorePointsSchema,
  milestones: z.array(
    z.looseObject({
      scorePoints: z.number().int().positive(),
      currency: countSchema,
    })
  ),
  missions: z.array(hreMissionSchema),
  leaderboard: hreLeaderboardSchema,
  chestShop: z.array(hreChestSchema),
  ohSoCloseOffer: z.looseObject({
    unlock: hreOhSoClosePriceSchema.optional(),
    ascension: hreOhSoClosePriceSchema.optional(),
  }),
  // From game update 1.45 on (tacticus-planner-api#357): the number the event's paid offers carry,
  // its mission chains (an event with chains serves no `missions`) and Battle Pass currency.
  trackingEventNumber: z.number().int().nullish(),
  chains: z.array(hreChainSchema).default([]),
  battlePass: hreBattlePassSchema.default({
    dailyCurrency: [],
    weeklyPremiumCurrency: 0,
  }),
})
