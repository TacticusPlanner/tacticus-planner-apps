import type {
  LegendaryEventRun,
  LegendaryEventRunInputs,
} from "../model/plan.types"
import type {
  LegendaryEvent,
  LegendaryEventBattle,
  LegendaryEventUnit,
} from "../model/types"
import {
  unitDamageShare,
  unitDealtDamageTypes,
} from "./damage-profile-exclusions"
import { runInputValues } from "./run-inputs"

/** One served event mission: a typed requirement parsed server side from its raw `text`. */
export type LegendaryEventMission = LegendaryEvent["regularMissions"][number]

export type LegendaryEventMissionTrack = "regular" | "premium"

/** A mission with the track it belongs to (indexes repeat across tracks). */
export interface LegendaryEventMissionRef {
  track: LegendaryEventMissionTrack
  mission: LegendaryEventMission
}

/**
 * Mission kinds every token progresses as far as the planner can tell, so they never pick a token:
 * `anyBattle` (waves and plain damage), and `winWithoutSummon`, because the catalog marks summoned
 * NPCs rather than the characters that summon them, so a summoner cannot be told apart.
 */
export const UNTRACKED_MISSION_KINDS: ReadonlySet<string> = new Set([
  "anyBattle",
  "winWithoutSummon",
])

/** A track's missions, dropping entries a catalog cached before typed missions still holds as
 *  plain strings (they cannot be matched or ticked). */
export function eventMissions(
  event: Pick<LegendaryEvent, "regularMissions" | "premiumMissions">,
  track: LegendaryEventMissionTrack
): LegendaryEventMission[] {
  const list: readonly unknown[] =
    track === "regular" ? event.regularMissions : event.premiumMissions
  return list.filter(
    (mission): mission is LegendaryEventMission =>
      typeof mission === "object" && mission !== null && "kind" in mission
  )
}

/**
 * How many of a track's missions are done (spec: missions are done in order): the game unlocks them
 * one at a time, so the first `count` missions in order are done. Ticks stored before missions were
 * ordered count by how many there are.
 */
export function doneMissionCount(
  missions: readonly LegendaryEventMission[],
  completed: readonly number[]
): number {
  return Math.min(missions.length, new Set(completed).size)
}

/** The stored Done list for the first `count` missions of a track, in order. */
export function doneMissionIndexes(
  missions: readonly LegendaryEventMission[],
  count: number
): number[] {
  return missions.slice(0, Math.max(0, count)).map((mission) => mission.index)
}

interface RunMissionsInput {
  event: Pick<LegendaryEvent, "regularMissions" | "premiumMissions">
  runs: readonly LegendaryEventRunInputs[] | undefined
  currentRun: LegendaryEventRun | null
  showPaidOptions: boolean
}

/** Each counted track of `currentRun` with its missions and how many are done: regular always,
 *  premium only with Show paid options on and the premium track planned. */
function runTracks({
  event,
  runs,
  currentRun,
  showPaidOptions,
}: RunMissionsInput) {
  if (currentRun === null) return []
  const values = runInputValues(runs, currentRun)
  const track = (
    name: LegendaryEventMissionTrack,
    completed: readonly number[]
  ) => {
    const missions = eventMissions(event, name)
    return {
      track: name,
      missions,
      done: doneMissionCount(missions, completed),
    }
  }
  return [
    track("regular", values.completedRegularMissions),
    ...(showPaidOptions && values.premiumMissions > 0
      ? [track("premium", values.completedPremiumMissions)]
      : []),
  ]
}

/**
 * The missions of the current run still to do (spec: missions are done in order), per track in
 * mission order: the first of each track is the one battles progress now, the rest open in turn.
 * None without a current run.
 */
export function openMissions(
  input: RunMissionsInput
): LegendaryEventMissionRef[] {
  return runTracks(input).flatMap(({ track, missions, done }) =>
    missions.slice(done).map((mission) => ({ track, mission }))
  )
}

/** The mission each track's battles progress now: the first open one of each track. */
export function currentMissions(
  open: readonly LegendaryEventMissionRef[]
): LegendaryEventMissionRef[] {
  const seen = new Set<LegendaryEventMissionTrack>()
  return open.filter((entry) => {
    if (seen.has(entry.track)) return false
    seen.add(entry.track)
    return true
  })
}

/** The missions of `run` already done (the first ones of each track), under the same rule as
 *  `openMissions`. None without a run. */
export function completedMissions(
  input: RunMissionsInput
): LegendaryEventMissionRef[] {
  return runTracks(input).flatMap(({ track, missions, done }) =>
    missions.slice(0, done).map((mission) => ({ track, mission }))
  )
}

/** A damage mission's damage target ("…, Deal 25k Psychic damage" is 25,000); null for other kinds
 *  and for a text without one. */
export function missionDamageTarget(
  mission: Pick<LegendaryEventMission, "kind" | "text">
): number | null {
  if (mission.kind !== "damageType") return null
  const match = /\bDeal (\d+(?:\.\d+)?)(k?) [^,]*damage\b/i.exec(mission.text)
  if (!match) return null
  const target = Math.round(Number(match[1]) * (match[2] ? 1000 : 1))
  return target > 0 ? target : null
}

/** What a mission needs to finish (spec: a token's mission amount). */
export interface MissionNeeds {
  /** Its count, or a damage mission's damage. */
  needed: number
  /** A damage mission also needs its waves defeated ("Defeat 15 waves…, Deal 25k Psychic
   *  damage"): the game counts both, and the mission is done once both are. */
  waves?: number
}

export function missionNeeds(
  mission: Pick<LegendaryEventMission, "kind" | "text" | "count">
): MissionNeeds {
  const count = Math.max(1, mission.count)
  const damage = missionDamageTarget(mission)
  return damage === null ? { needed: count } : { needed: damage, waves: count }
}

/** The factions and traits of a battle's enemies, resolved through the `npcs` dataset. */
export interface BattleEnemies {
  factions: ReadonlySet<string>
  traits: ReadonlySet<string>
  /** How many enemies and waves the battle holds, for mission counts; absent where only the
   *  faction and trait sets are known. */
  counts?: BattleEnemyCounts
}

interface BattleEnemyCounts {
  waves: number
  /** Every enemy across the waves, resolved through the dataset or not. */
  enemies: number
  /** The health of every enemy at its ladder row, summed: the damage a won battle deals at most
   *  (an enemy the dataset cannot resolve adds none). */
  health: number
  byFaction: ReadonlyMap<string, number>
  byTrait: ReadonlyMap<string, number>
}

/** Every wave's enemies of `battle`, each entry counted `count` times (a served entry stacks
 *  identical enemies, shown as "×N"); an id the dataset cannot resolve adds only to `enemies`. */
export function battleEnemies(
  battle: Pick<LegendaryEventBattle, "waves">,
  npcsById: ReadonlyMap<
    string,
    {
      factionId: string
      traits: readonly string[]
      stats?: readonly { health: number }[]
    }
  >
): BattleEnemies {
  const factions = new Set<string>()
  const traits = new Set<string>()
  const byFaction = new Map<string, number>()
  const byTrait = new Map<string, number>()
  let enemies = 0
  let health = 0
  for (const wave of battle.waves) {
    for (const enemy of wave.enemies) {
      const count = enemy.count
      enemies += count
      const npc = npcsById.get(enemy.id)
      if (!npc) continue
      // `ladderIndex` is 1-based; past the ladder's end the enemy adds no health.
      health +=
        (npc.stats?.[Math.max(0, enemy.ladderIndex - 1)]?.health ?? 0) * count
      factions.add(npc.factionId)
      byFaction.set(npc.factionId, (byFaction.get(npc.factionId) ?? 0) + count)
      for (const trait of new Set(npc.traits)) {
        traits.add(trait)
        byTrait.set(trait, (byTrait.get(trait) ?? 0) + count)
      }
    }
  }
  return {
    factions,
    traits,
    counts: {
      waves: battle.waves.length,
      enemies,
      health,
      byFaction,
      byTrait,
    },
  }
}

/**
 * Whether a token progresses `mission` (spec: a token progresses a mission by battle and team;
 * design D3). `members` are the team's non-reserve units; `enemies` is undefined when the battle has
 * no served waves, which progresses no faction mission.
 */
export function tokenProgressesMission(
  mission: LegendaryEventMission,
  members: readonly LegendaryEventUnit[],
  enemies: BattleEnemies | undefined
): boolean {
  switch (mission.kind) {
    case "anyBattle":
    case "winWithoutSummon": {
      return true
    }
    case "defeatFaction": {
      if (!enemies) return false
      // "Defeat N Daemon enemies" names a trait rather than a faction.
      if (mission.trait) return enemies.traits.has(mission.trait)
      return mission.faction !== null && enemies.factions.has(mission.faction)
    }
    case "defeatWithAlliance":
    case "useAbilitiesWithAlliance": {
      return members.some((unit) => unit.alliance === mission.alliance)
    }
    case "damageType":
    case "defeatWithDamageType": {
      const { damageType } = mission
      return (
        damageType !== null &&
        members.some((unit) => unitDealtDamageTypes(unit).includes(damageType))
      )
    }
    case "winWithoutTrait": {
      const { trait } = mission
      return (
        trait !== null && members.every((unit) => !unit.traits.includes(trait))
      )
    }
    default: {
      // A kind this client does not know progresses nothing rather than everything.
      return false
    }
  }
}

/** How far one token moves a mission (spec: a token's mission amount). `estimate` marks amounts
 *  the planner cannot know exactly (who lands the kill, how many abilities are cast). */
export interface MissionAmount {
  amount: number
  estimate: boolean
  /** A damage mission's waves the token defeats (any team counts them), next to `amount`'s damage
   *  (`MissionNeeds.waves`). */
  waves?: number
}

/** A damage mission's amount: the enemies' health dealt in the members' share of the type (none
 *  when no member deals it), and every wave (any team defeats them). A text without a damage
 *  target counts the waves the matching units deal that damage over. */
function damageMissionAmount(
  mission: LegendaryEventMission,
  members: readonly LegendaryEventUnit[],
  counts: BattleEnemyCounts | undefined,
  progresses: boolean
): MissionAmount {
  const waves = counts?.waves ?? 0
  if (missionDamageTarget(mission) === null || mission.damageType === null)
    return { amount: progresses ? waves : 0, estimate: true }
  const damage = progresses
    ? battleDamage(mission.damageType, members, counts?.health ?? 0)
    : 0
  return { amount: damage, estimate: true, waves }
}

/** The damage of `damageType` a won battle deals: the enemies' health, times the members' average
 *  share of that damage type (`unitDamageShare`). */
function battleDamage(
  damageType: string,
  members: readonly LegendaryEventUnit[],
  health: number
): number {
  if (members.length === 0) return 0
  const share =
    members.reduce((sum, unit) => sum + unitDamageShare(unit, damageType), 0) /
    members.length
  return Math.round(health * share)
}

/**
 * How much a won token adds to `mission`'s count, from the battle's enemy and wave counts and the
 * team's non-reserve members; null for the untracked kinds and unknown kinds. A token that does
 * not progress the mission (`tokenProgressesMission`) adds 0.
 */
export function tokenMissionAmount(
  mission: LegendaryEventMission,
  members: readonly LegendaryEventUnit[],
  enemies: BattleEnemies | undefined
): MissionAmount | null {
  if (UNTRACKED_MISSION_KINDS.has(mission.kind)) return null
  const progresses = tokenProgressesMission(mission, members, enemies)
  const counts = enemies?.counts
  switch (mission.kind) {
    case "defeatFaction": {
      if (!progresses || !counts) return { amount: 0, estimate: false }
      const amount = mission.trait
        ? (counts.byTrait.get(mission.trait) ?? 0)
        : (counts.byFaction.get(mission.faction ?? "") ?? 0)
      return { amount, estimate: false }
    }
    case "defeatWithAlliance":
    case "defeatWithDamageType": {
      // Every enemy, as if the matching units land every kill.
      return { amount: progresses ? (counts?.enemies ?? 0) : 0, estimate: true }
    }
    case "damageType": {
      return damageMissionAmount(mission, members, counts, progresses)
    }
    case "useAbilitiesWithAlliance": {
      // One ability per matching member per battle.
      const amount = members.filter(
        (unit) => unit.alliance === mission.alliance
      ).length
      return { amount, estimate: true }
    }
    case "winWithoutTrait": {
      return { amount: progresses ? 1 : 0, estimate: false }
    }
    default: {
      return null
    }
  }
}
