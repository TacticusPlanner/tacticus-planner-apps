import type { GameIcon } from "@workspace/game-catalog"
import type {
  BattleId,
  CampaignId,
  Rarity,
  UpgradeId,
} from "@workspace/game-domain"

import type {
  CampaignEventTier,
  CampaignInsight,
} from "@/entities/campaign-insight"

import type {
  AbilityMaterials,
  EstimateBlockedReason,
  EstimateOutcome,
  EstimateResourceId,
  MaterialPlanEstimate,
  RankSlotAllocation,
  ScarcestResource,
} from "@/entities/goal-farming"

import type { CampaignLockReason } from "../unlock-paths/campaign-track-gate"
import type { GoalUpgradeCoverage } from "./plan-upgrade-coverage"

// Input/output shapes for the Insights view's plan-wide aggregation (plan-insights-calc.ts), kept
// separate from the calc itself — mirrors estimate.domain.ts / estimate.ts.

export interface PlanInsightsTotals {
  /** Base upgrade materials still to farm, by rarity, after the plan spends owned stock in priority
   *  order (crafted and base alike). */
  upgradesByRarity: Partial<Record<Rarity, number>>
  shards: number
  mythicShards: number
}

/** What the plan still lacks once the account's stock is spent in priority order (V1's "Total
 *  Resources Missing"). Alliance keys are `Imperial`/`Xenos`/`Chaos`. */
export interface PlanMissingResources {
  abilityBadges: Partial<Record<string, Partial<Record<Rarity, number>>>>
  orbs: Partial<Record<string, Partial<Record<Rarity, number>>>>
  forgeBadges: Partial<Record<Rarity, number>>
  components: Partial<Record<string, number>>
  /** Raw level XP the owned XP books don't cover. */
  xp: number
  /** `xp` as whole books of the user's selected XP-book rarity; `null` without the level rules. */
  xpBooks: { rarity: Rarity; count: number } | null
  /** Gold to apply Rank goals' level-up books plus Ability goals' level costs (V1's gold totals). */
  gold: number
}

/** One item's gross need over the plan's goals beside what is still short once the account's stock
 *  is spent in priority order (`short` <= `need`). */
export interface ItemNeed {
  need: number
  short: number
}

/** The resources' have / need entries (Inventory's Ascension tab), from the same pass as
 *  `PlanMissingResources`: its numbers are the `short` here. Alliance keys are `Imperial`/`Xenos`/
 *  `Chaos`; an item no goal needs has no entry. */
export interface PlanResourceNeeds {
  abilityBadges: Partial<Record<string, Partial<Record<Rarity, ItemNeed>>>>
  orbs: Partial<Record<string, Partial<Record<Rarity, ItemNeed>>>>
  forgeBadges: Partial<Record<Rarity, ItemNeed>>
  components: Partial<Record<string, ItemNeed>>
  /** Raw level XP, whatever the book rarity. */
  xp: ItemNeed
}

/** An upgrade material's need, with the goals that ask for it. Base materials: the goals' need before
 *  base stock is spent (owned crafted items already count) and what is still to farm after stock and
 *  shop/Onslaught supply (Insights' Required and Missing). Crafted materials: how many the goals ask for
 *  once higher-tier stock is used, and how many of those the owned stock doesn't cover. */
export interface PlanUpgradeNeed extends ItemNeed {
  goalIds: string[]
}

/** One upgrade material of one goal: how many the goal needs and how many of those the stock doesn't
 *  cover (`short` <= `need`). Same rules as `PlanUpgradeNeed`, for a single goal. */
export interface GoalUpgradeNeed extends ItemNeed {
  id: UpgradeId
}

/** Every item's have / need over the scoped goals, keyed for a page that lists items one by one. */
export interface PlanItemNeeds extends PlanResourceNeeds {
  upgrades: ReadonlyMap<UpgradeId, PlanUpgradeNeed>
  /** Regular shards the scoped goals still need, by unit (character or MoW) id; a unit no goal
   *  promotes or ascends has no entry. */
  shards: ReadonlyMap<string, number>
}

/** A resource the plan still farms, ranked by the energy to clear it. */
export interface PlanInsightsBottleneck {
  id: EstimateResourceId
  label: string
  /** Still to farm after inventory and shop/Onslaught supply. */
  count: number
  /** At each goal's own node choice (pinned locations, else the cheapest node). */
  energyToClear: number
  /** `energyToClear` at the user's daily energy. */
  days: number
  goalIds: string[]
}

/** One base upgrade material the scoped goals farm (Insights "Show": Missing / Required). */
export interface PlanUpgradeMaterial {
  id: UpgradeId
  label: string
  rarity: Rarity
  /** The scoped goals' need before base stock is spent (owned crafted upgrades already count). */
  required: number
  /** Still to farm once stock and shop/Onslaught supply are spent in priority order. */
  missing: number
  /** To farm `missing`, at each goal's own node choice; 0 when nothing is missing or no node drops it. */
  energyToClear: number
  /** `energyToClear` on its own at the daily energy, ignoring priority and shared energy. */
  days: number
  /** When the global plan's schedule farms it for the scoped goals (its last raid day, raids and
   *  energy), or why a scoped goal can't finish it; absent when the schedule never raids it. */
  plan?: MaterialPlanEstimate
  goalIds: string[]
}

/** An owned base upgrade material beyond what every active goal requires (Insights "Show": Spare). */
export interface PlanSpareUpgrade {
  id: UpgradeId
  label: string
  rarity: Rarity
  spare: number
}

/** Something no farming can clear: a resource with no usable node, or a goal-wide block. */
export interface PlanInsightsBlocker {
  key: string
  reason: EstimateBlockedReason
  /** `null` for a goal-wide block (`SimulationLimit`, `UnsupportedCost`). */
  resourceId: EstimateResourceId | null
  label: string | null
  remaining: number
  goalIds: string[]
}

/** Why a campaign track can't be played yet. */
export type PlanCampaignLockReason = CampaignLockReason

/** A standing-campaign track worth pushing for the scoped goals (see `computeCampaignProgression`). */
export interface PlanCampaignProgression {
  /** `${campaignGroupId}:${type}`. */
  key: string
  campaignGroupId: CampaignId
  type: string
  /** Battles still to beat to clear the track. */
  battlesLeft: number
  /** False when the player has no progress on the track. */
  started: boolean
  /** Rough energy the goals' farming saves once the track is open. */
  energySaved: number
  /** Needs no reachable node drops that this track's locked nodes do, closest first. */
  unblocks: {
    resourceId: EstimateResourceId
    label: string
    count: number
    /** Battles to beat to reach the closest node that drops it, including the campaigns that must
     *  be cleared before this track opens. */
    battlesToGo: number
    goalIds: string[]
  }[]
  lockReasons: PlanCampaignLockReason[]
}

/** One estimated goal's finish, for the outlook's "what sets the date" list. */
export interface PlanInsightsGoalOutlook {
  goalId: string
  /** ISO `yyyy-mm-dd`, before any Onslaught token wait. */
  date: string
  days: number
}

/** A goal left out of the completion date, and why: the estimate's block reason, or `NotEstimated`
 *  for a goal with no farmed need to schedule (e.g. one waiting only on orbs). */
export interface PlanInsightsExcludedGoal {
  goalId: string
  reason: EstimateBlockedReason | "NotEstimated"
}

/** What farming one recommended campaign/event takes for the plan's still-needed resources. */
export interface PlanFarmingSpot {
  /** Distinct still-needed resources that drop there. */
  resourceCount: number
  /** Energy to clear all of them there, each at the campaign's most efficient node for it. */
  energy: number
  /** `energy` at the user's daily energy. */
  days: number
  /** Still-needed items (upgrades and shards, counted one by one) that drop there. */
  itemCount: number
  /** `itemCount` as a share (0-1) of every still-needed item the plan farms. */
  coverage: number
}

/** One still-needed resource on a campaign event track, at the track's cheapest node for it. */
export interface PlanEventTrackMaterial {
  resourceId: EstimateResourceId
  /** Still-needed items of it. */
  count: number
  battleId: BattleId
  campaignGroupId: CampaignId
  type: string
  challenge: boolean
  nodeNumber: number
  /** The node's track (on the whole-event view, which track to farm it on). */
  tier: CampaignEventTier
  /** Raids at that node to drop `count`. */
  runs: number
  energy: number
  /** The goals that need it. */
  goalIds: string[]
  /** Only campaign events drop it: no regular campaign node does. */
  eventOnly: boolean
  /** The player has reached the node (event progress); false shows it locked. */
  reached: boolean
}

/** One track (Standard or Extremis) of a campaign event, or the whole event (both tracks, each need
 *  at the cheaper node), for the Campaign Events planner. */
export interface PlanEventTrack {
  /** `<eventId>:<tier>`. */
  id: string
  /** The event campaign, the id of its "Best events to farm" insight. */
  eventId: string
  label: string
  icon?: GameIcon
  tier: CampaignEventTier | "event"
  /** Event-only first, then costliest. */
  materials: PlanEventTrackMaterial[]
  spot: PlanFarmingSpot
  /** Every goal a material on the track is for. */
  goalIds: string[]
  /** Needed items on the track that only campaign events drop. */
  eventOnlyItemCount: number
  /** Needed items whose node the player has not reached yet. */
  lockedItemCount: number
}

/** "Best campaigns/events to farm" over one set of nodes (what the player reached, or every node). */
export interface PlanFarmingInsights {
  campaignInsights: CampaignInsight<EstimateResourceId>[]
  eventInsights: CampaignInsight<EstimateResourceId>[]
  farmingSpotsByInsightId: Map<string, PlanFarmingSpot>
  benefitingGoalIdsByInsightId: Map<string, string[]>
}

/** A goal's remaining resources after the plan spends the shared stock in priority order, overriding
 *  the goal's standalone figures. Absent (a paused goal) means the standalone need applies. */
export interface PlanNetResources {
  orbsByType?: Partial<Record<Rarity, number>>
  shards?: number
  mythicShards?: number
  /** Ascension goals in the plan: each orb rarity the goal needs (gross) beside the player's stock of it
   *  at the goal's turn in priority order, uncapped (V1's orb "x/y"; the Machine of War pool logic). */
  orbPool?: {
    neededByRarity: Partial<Record<Rarity, number>>
    availableByRarity: Partial<Record<Rarity, number>>
  }
  /** Ascension goals: owned shards the plan spends on the goal against its gross shard cost. */
  shardProgress?: {
    shards: { owned: number; needed: number }
    mythicShards: { owned: number; needed: number }
  }
  /** Rank goals: gold to apply the level-up books (V1's Rank "Gold"), never netted against stock. */
  levelGold?: number
  /** Rank goals partly covered by a higher-priority goal: the goal's standalone slots and energy. */
  standalone?: { slots: number; energy: number }
  /** Rank/Ability goals whose level requirement is partly covered by a higher-priority goal of the
   *  same unit: the level the goal's own interval starts from (displayed "Lv 35 -> 38"). */
  levelChainedFrom?: number
}

export interface PlanInsightsResult {
  totals: PlanInsightsTotals
  missing: PlanMissingResources
  /** Each item's gross need beside its shortfall (Inventory), from the same pass as `missing`. */
  itemNeeds: PlanItemNeeds
  energyTotal: number
  onslaughtTokens: number
  onslaughtDays: number
  estimates: ReadonlyMap<string, EstimateOutcome>
  /** What most of each goal's raid energy goes to, and how many it still lacks; a goal without raids
   *  has no entry. */
  scarcestByGoalId: ReadonlyMap<string, ScarcestResource>
  potentialProgressByGoalId: Map<string, number>
  /** Each Rank goal's upgrade slots as allocated in the one plan (`allocated`: net of applied slots and
   *  slots a higher-priority goal for the same character already claimed) beside the goal's own
   *  `standalone` count — `allocated` 0 with `standalone` above 0 means an earlier goal covers it. */
  rankSlotsByGoalId: Map<string, RankSlotAllocation>
  /** Each Ability goal's gold/badges/forge badges/components as allocated in the one plan (net of
   *  levels a higher-priority goal for the same unit covers); `null` when nothing is left. */
  abilityMaterialsByGoalId: Map<string, AbilityMaterials | null>
  planNetByGoalId: Map<string, PlanNetResources>
  /** Potential progress of each Rank/Ability goal's *level requirement* from owned XP books, keyed by
   *  that goal's id — separate from `potentialProgressByGoalId`, which is the same goal's material
   *  Potential. */
  levelPotentialProgressByGoalId: Map<string, number>
  /** Each Rank/Ability goal's own charged XP interval (show-xp-book-availability-per-goal) — raw XP,
   *  rarity-agnostic; a consumer converts it to a *needed* book-equivalent count in the user's
   *  selected XP-book rarity. Only a goal whose character is below its required level gets an entry. */
  levelChargedXpByGoalId: Map<string, number>
  /** The shared owned-book pool's raw XP total at each Rank/Ability goal's own turn in priority order
   *  (show-xp-book-availability-per-goal) — raw XP, rarity-agnostic; a consumer converts it to an
   *  *available* book-equivalent count in the user's selected XP-book rarity. Only a goal whose
   *  character is below its required level gets an entry. */
  levelPoolXpAvailableByGoalId: Map<string, number>
  /** The latest completion date (ISO `yyyy-mm-dd`) among the plan's goals that could be estimated,
   *  extended by Onslaught token accumulation when the plan needs more tokens than the account
   *  holds. `null` only when *no* goal in the plan could be estimated — a goal that is blocked or
   *  uncostable is excluded from the maximum rather than suppressing it (`unestimatedGoalCount`). */
  completionDate: string | null
  /** How many of the plan's goals are *not* behind `completionDate` — blocked, unestimated, or
   *  filtered out before estimation. Surfaces showing the date must show this alongside it, so a
   *  partial date never reads as covering the whole plan (see the `plan-completion-outlook` spec). */
  unestimatedGoalCount: number
  /** Every planned goal's estimated finish date (ISO `yyyy-mm-dd`), scope or not: the goals a
   *  project-scoped `completionDate` would be the latest of. Blocked and unestimated goals are absent. */
  goalDates: ReadonlyMap<string, string>
  /** Every planned goal's base upgrade materials still to farm (the same count `totals.upgradesByRarity`
   *  sums for the scoped goals), scope or not. */
  upgradesToFarmByGoalId: ReadonlyMap<string, number>
  /** Every planned goal's upgrade materials, base and crafted, scope or not: its own need and what is
   *  still short once the goals ranked ahead of it have taken their share of the stock. A goal an
   *  earlier one covers entirely, or that needs no upgrades, has no entry. */
  upgradeNeedsByGoalId: ReadonlyMap<string, readonly GoalUpgradeNeed[]>
  /** Goals whose upgrades goals ranked ahead for the same unit already cover, in part or in full; a
   *  goal they cover nothing of has no entry. */
  upgradeCoverageByGoalId: ReadonlyMap<string, GoalUpgradeCoverage>
  /** Every goal the run planned (Active, in priority order), scope or not; the ones missing from
   *  `goalDates` are what a scoped `unestimatedGoalCount` would count. */
  plannedGoalIds: readonly string[]
  /** The day the plan's Onslaught token wait ends, or null when it needs no wait. It extends a
   *  completion date that is earlier, and never creates one. */
  onslaughtWaitDate: string | null
  /** The scoped goals behind `completionDate`, latest finish first. */
  goalOutlook: PlanInsightsGoalOutlook[]
  /** The scoped goals `unestimatedGoalCount` counts, with their reason. */
  excludedGoals: PlanInsightsExcludedGoal[]
  bottlenecks: PlanInsightsBottleneck[]
  blockers: PlanInsightsBlocker[]
  /** The scoped goals' base upgrade materials one by one, highest rarity first, slowest first. */
  upgradeMaterials: PlanUpgradeMaterial[]
  /** Owned base upgrade materials no active goal needs, ignoring the project scope. */
  spareUpgrades: PlanSpareUpgrade[]
  campaignInsights: CampaignInsight<EstimateResourceId>[]
  eventInsights: CampaignInsight<EstimateResourceId>[]
  /** Each campaign/event insight's farming summary, by the insight's `id`. */
  farmingSpotsByInsightId: Map<string, PlanFarmingSpot>
  /** Every goal id that contributed a resource to a given insight (by the insight's `id`) — the
   *  "which characters/MoW benefit" list (plan §16 phase 7); resolve goalId -> entity via the
   *  member list itself or `useGoalCatalog().getEntityName`. */
  benefitingGoalIdsByInsightId: Map<string, string[]>
  /** Plan › Campaign Events: every event's Standard and Extremis tracks and whole event over every
   *  node, ranked; a node the player hasn't reached is marked on its material. */
  eventTracks: PlanEventTrack[]
  /** The same farming insights over every catalog node, reached or not (the Insights "All"
   *  locations view). The fields above cover the nodes the player has reached. */
  allLocations: PlanFarmingInsights
  /** "Campaigns to push": uncleared campaign tracks that unblock or cheapen the scoped goals. */
  campaignProgression: PlanCampaignProgression[]
}

export const EMPTY_PLAN_INSIGHTS_RESULT: PlanInsightsResult = {
  totals: { upgradesByRarity: {}, shards: 0, mythicShards: 0 },
  missing: {
    abilityBadges: {},
    orbs: {},
    forgeBadges: {},
    components: {},
    xp: 0,
    xpBooks: null,
    gold: 0,
  },
  itemNeeds: {
    abilityBadges: {},
    orbs: {},
    forgeBadges: {},
    components: {},
    xp: { need: 0, short: 0 },
    upgrades: new Map(),
    shards: new Map(),
  },
  energyTotal: 0,
  onslaughtTokens: 0,
  onslaughtDays: 0,
  estimates: new Map(),
  scarcestByGoalId: new Map(),
  potentialProgressByGoalId: new Map(),
  rankSlotsByGoalId: new Map(),
  abilityMaterialsByGoalId: new Map(),
  planNetByGoalId: new Map(),
  levelPotentialProgressByGoalId: new Map(),
  levelChargedXpByGoalId: new Map(),
  levelPoolXpAvailableByGoalId: new Map(),
  completionDate: null,
  unestimatedGoalCount: 0,
  goalDates: new Map(),
  upgradesToFarmByGoalId: new Map(),
  upgradeNeedsByGoalId: new Map(),
  upgradeCoverageByGoalId: new Map(),
  plannedGoalIds: [],
  onslaughtWaitDate: null,
  goalOutlook: [],
  excludedGoals: [],
  bottlenecks: [],
  blockers: [],
  upgradeMaterials: [],
  spareUpgrades: [],
  campaignInsights: [],
  eventInsights: [],
  farmingSpotsByInsightId: new Map(),
  benefitingGoalIdsByInsightId: new Map(),
  eventTracks: [],
  allLocations: {
    campaignInsights: [],
    eventInsights: [],
    farmingSpotsByInsightId: new Map(),
    benefitingGoalIdsByInsightId: new Map(),
  },
  campaignProgression: [],
}
