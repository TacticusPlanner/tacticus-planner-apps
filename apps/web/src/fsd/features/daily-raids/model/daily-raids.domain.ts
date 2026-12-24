import type {
  CampaignDescriptor,
  GameIcon,
  ShopRewardOffer,
} from "@workspace/game-catalog"
import type {
  BattleId,
  Progression,
  Rank,
  Rarity,
  UnitId,
  UpgradeId,
} from "@workspace/game-domain"

import type { GoalKind } from "@/entities/goal"
import type {
  EstimateBlocker,
  FilteredOutNeed,
  MaterialPlanEstimate,
  RaidBreakdownEntry,
  RaidDaySchedule,
  RaidPlanSummary,
} from "@/entities/goal-farming"

import type { CheaperThanElite } from "./cheaper-than-elite"
import type { TodaysAttempt } from "./daily-raids-energy"
import type { EventFarm } from "./home-screen-event-farm"
import type { MissionGoalNode, MissionRaidPlan } from "./mission-raids"

export type DailyRaidGoalViewModel = {
  goalId: string
  priority: number
  unitId: UnitId
  unitType: "Character" | "Mow"
  unitLabel: string
  targetLabel: string
  goalKind: GoalKind
  // Only set when goalKind === "Rank" — the raw target rank, for icon-only rendering.
  targetRank?: Rank
  // Only set when goalKind === "Ascension" — the target progression, for the compact icon form.
  targetProgression?: Progression
}

export type DailyRaidResourceVisual =
  | {
      kind: "upgrade"
      id: UpgradeId
      rarity: Rarity
      crafted: boolean
    }
  | { kind: "shard"; unitId: UnitId }

/** What a single campaign node drops, as Today's Attempts renders it (icon + tooltip text). */
export type DailyRaidBattleResource = {
  /** The plan's resource id (an upgrade id or `shards_<unit>`), so a row can look up its have/need. */
  resourceId: string
  label: string
  visual: DailyRaidResourceVisual
}

/** A goal in the plan with at least one requirement that has no supported source. `partial` means
 *  its obtainable work is still scheduled; either way it has no completion date. */
export type DailyRaidBlockedGoal = {
  goalId: string
  blockers: EstimateBlocker[]
  partial: boolean
}

export type DailyRaidResourceProgress = {
  owned: number
  target: number
}

/** Combine goals: a resource's have/need over every goal, with the goals still short of it. */
export type CombinedResourceProgress = DailyRaidResourceProgress & {
  goalIds: readonly string[]
}

export type DailyRaidResourceUrgency = {
  days: number
  energyTotal: number
}

/** Goals farmed as one block in a run whose other goals aren't in it: a combined project, or the goals
 *  of a Combined account whose projects have no order of their own. */
export type DailyRaidPool = {
  poolId: string
  /** The project; absent for the account's goals. */
  project?: { name: string; color: string | null }
  /** Its highest-priority goal's: where the block stands among the other goals. */
  priority: number
  /** Have/need per resource over the block's goals, now. */
  resourceTotals: ReadonlyMap<string, DailyRaidResourceProgress>
  /** The same at the start of each plan day, for the resources raided for the block that day. */
  progressByDay: ReadonlyMap<
    number,
    ReadonlyMap<string, CombinedResourceProgress>
  >
  urgencyByResource: ReadonlyMap<string, DailyRaidResourceUrgency>
}

export type DailyRaidLocationViewModel = {
  id: string
  // The campaign's display name with its mirror qualifier (e.g. "Indomitus Mirror") but no
  // difficulty — the first line of the location-primary Today/Bonus/Home rendering. Falls back to
  // the raw battle id when the catalog has no descriptor for the battle.
  campaignName: string
  // Difficulty word + node number + a challenge node's "B" (e.g. "Elite 40", "Extremis 12B"; a
  // campaign event's Standard tier has no word, just "12B") — the
  // second line of that same rendering. Empty when the catalog has no descriptor, in which case
  // renderers omit the line entirely rather than inventing one.
  nodeLabel: string
  /** Identifies the campaign with its difficulty (Indomitus, Indomitus Elite and Indomitus Mirror
   *  Elite are three campaigns): the campaign group and battle type. Used to keep same-campaign
   *  upgrades together in Today's order. */
  campaignKey?: string
  // Just the difficulty word that opens `nodeLabel` ("Elite", "Extremis"), so renderers can set it
  // apart (italic) from the campaign name and node number. Absent when the catalog has no descriptor.
  difficultyLabel?: string
  // Compact "{name} {code} {node}{B?}" form Raids Plan's chips still use verbatim.
  shortLabel: string
  challenge: boolean
  /** Must be played, not raided: raids need 3 medals (see `manualBattleIds`). */
  manual?: boolean
  /** A campaign event's node rather than a standing campaign's. */
  isEvent?: boolean
  icon?: GameIcon
}

/**
 * The two lines a location renders as: the campaign's name (with "Mirror", since a mirror tier is a
 * campaign of its own), then its difficulty word + node number (+ "B" for a challenge node). A battle the catalog has no descriptor for keeps its raw id on the
 * first line and gets no second line — a node number with no tier word identifies nothing.
 */
export function campaignLocationLabels(
  battleId: BattleId,
  battle: { nodeNumber: number; challenge: boolean },
  descriptor: CampaignDescriptor | undefined,
  display: {
    campaignName: (descriptor: CampaignDescriptor) => string
    difficultyLabel: (descriptor: CampaignDescriptor) => string
  }
): Pick<
  DailyRaidLocationViewModel,
  "campaignName" | "nodeLabel" | "difficultyLabel"
> {
  if (!descriptor) return { campaignName: battleId, nodeLabel: "" }
  const node = `${battle.nodeNumber}${battle.challenge ? "B" : ""}`
  const campaignName = display.campaignName(descriptor)
  // Empty for a Standard tier, storyline or campaign event ("Saim-Hann 42", "Death Guard 3"): the
  // location icon already tells it from Elite.
  const difficultyLabel = display.difficultyLabel(descriptor)
  if (!difficultyLabel) return { campaignName, nodeLabel: node }
  return {
    campaignName,
    nodeLabel: `${difficultyLabel} ${node}`,
    difficultyLabel,
  }
}

export function dailyRaidResourceKey(goalId: string, resourceId: string) {
  return `${goalId}:${resourceId}`
}

/** Display label for a character's shard resource — shared so a node resolved from the plan and the
 *  same node resolved from the catalog (see `buildResourceByBattle`) never read differently. */
export function shardResourceLabel(characterName: string) {
  return `${characterName} shards`
}

/**
 * Optional display-text hooks for a farmable resource, so this model layer keeps taking catalog
 * records rather than a `t` (tests and any non-React caller can omit them and get the catalog's own
 * English). `use-daily-raids` supplies one implementation to both the plan path (`calculateDailyRaids`)
 * and the catalog path (`buildResourceByBattle`) — passing it to only one would reintroduce exactly
 * the split `shardResourceLabel` exists to prevent.
 *
 * `catalogLabel`/`characterName` are the catalog's own strings, passed through as the `defaultValue`
 * for the id-keyed `upgrades`/`characters` namespaces.
 */
export type DailyRaidResourceLabels = {
  upgrade?: (id: UpgradeId, catalogLabel: string) => string
  shards?: (unitId: UnitId, characterName: string) => string
}

/** One shop that sells a resource: its cheapest listing per item, as sold. */
export type ResourceShopSource = {
  shopId: string
  rewardQty: number
  currency: string
  cost: number
}

/** Every catalog source of one plan resource (an upgrade, `shard:<unit>` or `mythic-shard:<unit>`). */
export type ResourceSources = {
  /** Campaign nodes (standing campaigns and campaign events) that drop it, in catalog order. */
  battleIds: readonly BattleId[]
  /** Shops that sell it, by shop id. */
  shops: readonly ResourceShopSource[]
}

export type DailyRaidsReadyViewModel = {
  status: "ready"
  today: RaidDaySchedule
  bonus: RaidDaySchedule
  /** Every raid still open today at the real attempts left (unlimited energy). Bonus Raids list it
   *  once today's real energy spend reaches the daily energy limit. */
  raidsLeftToday: RaidDaySchedule
  planDays: RaidDaySchedule[]
  planSummary: RaidPlanSummary
  /** Per material, when this run's plan is done farming it, or why it can't (material details'
   *  "In your plan" line); a material the plan never raids has no entry. */
  materialPlan: ReadonlyMap<string, MaterialPlanEstimate>
  /** Goals whose plan outcome is Blocked, in priority order — same result the schedule came from. */
  blockedGoals: DailyRaidBlockedGoal[]
  /** Needs the applied Raids Filters left with no allowed node in Today's run. Today only: the Plan
   *  and `blockedGoals` are unfiltered and never carry these. */
  filteredOut: FilteredOutNeed[]
  dailyEnergy: number
  goalsById: ReadonlyMap<string, DailyRaidGoalViewModel>
  /** Every shop offer a goal in this run selected, by `offerId` — resolves a schedule day's
   *  `shopEntries` into purchases and currency (see `plan-day-cells`). */
  shopOffersById: ReadonlyMap<string, ShopRewardOffer>
  resourceLabels: ReadonlyMap<string, string>
  resourceVisuals: ReadonlyMap<string, DailyRaidResourceVisual>
  resourceUrgencyByGoalAndResource: ReadonlyMap<
    string,
    DailyRaidResourceUrgency
  >
  /** Every goal of the run is farmed as one: Today lists one combined list instead of goal groups, and
   *  the plan days pool every goal too. */
  combineGoals?: boolean
  /** The block each goal is farmed in, when only some of the run's goals are combined. */
  poolsByGoalId?: ReadonlyMap<string, DailyRaidPool>
  /** Combine goals only (empty otherwise): urgency per resource over every goal pooled as one. */
  resourceUrgencyByResource?: ReadonlyMap<string, DailyRaidResourceUrgency>
  /** Have/need per resource over every goal in the run: total target and what the player holds. */
  resourceTotals: ReadonlyMap<string, DailyRaidResourceProgress>
  /** The goals `resourceTotals` counts per resource, highest priority first. */
  goalIdsByResource: ReadonlyMap<string, readonly string[]>
  /** Combine goals only: per plan day, `resourceTotals` for the resources it raids, moved on by the
   *  earlier days' farming. */
  combinedProgressByDay?: ReadonlyMap<
    number,
    ReadonlyMap<string, CombinedResourceProgress>
  >
  resourceProgressByDay: ReadonlyMap<
    number,
    ReadonlyMap<string, DailyRaidResourceProgress>
  >
  locationsByBattleId: ReadonlyMap<BattleId, DailyRaidLocationViewModel>
  /** The player has reached nodes of a running campaign event — Today offers the "CE nodes only"
   *  quick filter only then (or while it is on). */
  hasActiveEventBattles: boolean
  // What every raidable node drops, straight from the catalog and independent of this project's
  // plan — Today's Attempts is account-wide, so it needs an icon for nodes the plan never mentions.
  resourceByBattleId: ReadonlyMap<BattleId, DailyRaidBattleResource>
  /** Every catalog source (campaign and event nodes, shops) per plan resource id, independent of the
   *  plan — the Schedule tooltip lists the ones a day doesn't use as alternatives. */
  sourcesByResource: ReadonlyMap<string, ResourceSources>
  /** The nodes the player has reached, the manual ones "Raidable only" leaves out of the plan
   *  included; an alternative outside it reads as locked. */
  eligibleBattleIds: ReadonlySet<BattleId>
  /** Non-Elite nodes cheaper per item than any raidable Elite node for the same drop, keyed by
   *  `cheaperThanEliteKey`: their rows say why Raids picks them over the Elite node. */
  cheaperThanElite?: ReadonlyMap<string, CheaperThanElite>
  attemptsUsedByBattle: ReadonlyMap<BattleId, number>
  // Real, account-wide energy spent today per synced attempts at standing (non-event) campaign
  // nodes — independent of this project's simulated plan, and NOT capped at `dailyEnergy`.
  realEnergyUsedToday: number
  // Real, per-node attempts remaining today for standing (non-event) campaign nodes, keyed by
  // BattleId — the ground truth for de-duping an exhausted location out of Today's/Bonus's normal
  // schedule listing (attemptsLeft === 0), independent of the simulated plan's own attempt counters.
  attemptsLeftByBattle: ReadonlyMap<BattleId, number>
  // Every standing-campaign node actually raided today, account-wide — backs the "Today's
  // Attempts" section (not scoped to this project's schedule).
  todaysAttempts: TodaysAttempt[]
  /** The Dailies > HSE farm list; set only when the run was given the event inputs. */
  eventFarm?: EventFarm
  /** The Dailies > HRE tab: per node, the best-priority goal it feeds. */
  missionGoalNodes?: ReadonlyMap<BattleId, MissionGoalNode>
  /** The Dailies > HRE tab: Today's run again under the current mission's node rules
   *  (`missionToday`), whose raids the HRE suggestions start from, in Today's order. */
  missionTodayEntries?: readonly RaidBreakdownEntry[]
  /** The Dailies > HRE raid suggestions; set only when the run was given a mission request. */
  missionRaids?: MissionRaidPlan
}

export type DailyRaidsCalculationViewModel = Omit<
  DailyRaidsReadyViewModel,
  | "locationsByBattleId"
  | "hasActiveEventBattles"
  | "resourceByBattleId"
  | "sourcesByResource"
  | "eligibleBattleIds"
  | "cheaperThanElite"
  | "realEnergyUsedToday"
  | "attemptsLeftByBattle"
  | "todaysAttempts"
>

/** What the page can still show without a goal plan: the HRE raid suggestions with the labels their
 *  rows need, and where each material comes from. */
type MissionRaidsOnly = {
  missionRaids?: MissionRaidPlan
  locationsByBattleId?: ReadonlyMap<BattleId, DailyRaidLocationViewModel>
  /** As on the ready view: HRE offers "CE nodes only" without a goal plan too. */
  hasActiveEventBattles?: boolean
  sourcesByResource?: DailyRaidsReadyViewModel["sourcesByResource"]
  eligibleBattleIds?: DailyRaidsReadyViewModel["eligibleBattleIds"]
  attemptsLeftByBattle?: DailyRaidsReadyViewModel["attemptsLeftByBattle"]
}

export type DailyRaidsViewModel =
  | ({ status: "no-goals" } & MissionRaidsOnly)
  | { status: "loading" }
  | { status: "error" }
  | ({ status: "no-farmable" } & MissionRaidsOnly)
  | DailyRaidsReadyViewModel
