import type { NpcRecord, NpcStatRow } from "@/entities/npc"
import { resolveLadderRow } from "@/entities/npc"

import { isBoardPickup } from "./quest-battles"
import type { QuestBattle } from "./quest-battles"
import { fullClearPoints, MAX_MEDALS, scoreQuest } from "./quest-score"
import type { QuestBattleEntry, QuestScore, QuestScoring } from "./quest-score"
import type { QuestObjectiveBadge, QuestTeam } from "./quest-team"
import { required } from "@/shared/lib"

/** A clear under this margin is "Close" (design D3); tune with calibration. */
const MARGINAL_MARGIN = 0.15
/**
 * The power ratio r: 1.0 until `calibrateQuestPowerRatio` has enough samples (design D5). While it is
 * uncalibrated the estimate block says so; drop that label when r is calibrated.
 */
const QUEST_POWER_RATIO = 1
const MIN_CALIBRATION_SAMPLES = 5
const CAP_GAINS_SHOWN = 3

/**
 * A battle's power B: its served `power` when recorded, else the sum of `count` × NPC power at the
 * enemy's ladder row over the enemies that are not board pickups. Null when an enemy is unknown, its
 * index is past its ladder, or its power cannot be computed.
 */
export function questBattlePower(
  battle: Pick<QuestBattle, "power" | "enemies">,
  npcOf: (id: string) => NpcRecord | undefined,
  powerOf: (npcId: string, row: NpcStatRow) => number | null
): number | null {
  if (battle.power !== null && battle.power !== undefined) return battle.power
  let total = 0
  for (const enemy of battle.enemies) {
    const npc = npcOf(enemy.id)
    if (isBoardPickup(enemy.id, npc)) continue
    const resolved = resolveLadderRow(npc, enemy.ladderIndex)
    if (!resolved) return null
    const power = powerOf(enemy.id, resolved.row)
    if (power === null) return null
    total += enemy.count * power
  }
  return total
}

export type QuestTeamEstimate = {
  power: number
  clears: boolean
  /** E ÷ (r × B) − 1. */
  margin: number
  marginal: boolean
  /** At most: points for a clear at 3 medals and full Lightning Victory with every objective the
   *  team does not rule out (including those that depend on play, like no damage taken). */
  points: number
  /** At least: 3 medals with no Lightning Victory and only the objectives the team's lineup is sure
   *  to meet (Severyn, Dec 9 2026: unit power predicts the 3-medal clear, not how well it is played). */
  minPoints: number
  /** The objective ticks a clear can earn, in served order (feeds the "at most" projection). */
  objectives: boolean[]
  /** The objective ticks the lineup is sure of, in served order (feeds the "at least" projection). */
  sureObjectives: boolean[]
}

type QuestGivenUp = { index: number; breakers: string[] }

export type QuestBattleEstimate =
  | { kind: "unknown" }
  | {
      kind: "ready"
      /** r × B. */
      required: number
      first: QuestTeamEstimate
      /** The hard-rules team, when the first estimate fails or is close and its team differs. */
      second:
        | (QuestTeamEstimate & { team: QuestTeam; givenUp: QuestGivenUp[] })
        | null
      /** 1 − E ÷ (r × B) of the better team, when neither clears. */
      shortfall: number | null
      /** The better team's members below the cap with the power they would gain at it. */
      capGains: { unitId: string; gain: number }[]
    }

/** Ticks per objective for a clear: every objective the badge does not rule out. */
function keptObjectives(badges: readonly QuestObjectiveBadge[]): boolean[] {
  return badges.map(
    (badge) =>
      badge.kind !== "unreachable" &&
      badge.kind !== "noEligible" &&
      badge.kind !== "notMet"
  )
}

/** Ticks per objective the lineup itself guarantees (a met restriction or damage type). */
function sureObjectives(badges: readonly QuestObjectiveBadge[]): boolean[] {
  return badges.map((badge) => badge.kind === "met")
}

const objectivePoints = (
  battle: Pick<QuestBattle, "objectives">,
  ticks: readonly boolean[]
) =>
  battle.objectives.reduce(
    (sum, objective, index) => sum + (ticks[index] ? objective.score : 0),
    0
  )

function teamEstimate(
  team: QuestTeam,
  battle: Pick<QuestBattle, "objectives">,
  required: number,
  scoring: QuestScoring
): QuestTeamEstimate | null {
  if (team.totalPower === null) return null
  const objectives = keptObjectives(team.badges)
  const sure = sureObjectives(team.badges)
  const margin = required > 0 ? team.totalPower / required - 1 : 0
  const clears = team.totalPower >= required
  return {
    power: team.totalPower,
    clears,
    margin,
    marginal: clears && margin < MARGINAL_MARGIN,
    points: fullClearPoints(scoring) + objectivePoints(battle, objectives),
    minPoints:
      MAX_MEDALS * scoring.pointsPerStar + objectivePoints(battle, sure),
    objectives,
    sureObjectives: sure,
  }
}

const sameMembers = (a: QuestTeam, b: QuestTeam) =>
  a.members.length === b.members.length &&
  a.members.every((member, index) => member.unitId === b.members[index]?.unitId)

/**
 * The two estimates of one battle (spec: quest-event-clear-estimates). The second, hard-rules team
 * is built only when the first fails or is close (design D2), and kept only when its members differ.
 * `gainAtCap` is a member's power at the full cap minus its capped power, or null.
 */
export function estimateQuestBattle(input: {
  battle: Pick<QuestBattle, "objectives">
  battlePower: number | null
  team: QuestTeam
  buildHardRulesTeam: () => QuestTeam
  gainAtCap: (unitId: string) => number | null
  scoring: QuestScoring
  ratio?: number
}): QuestBattleEstimate {
  const ratio = input.ratio ?? QUEST_POWER_RATIO
  if (input.battlePower === null) return { kind: "unknown" }
  const required = ratio * input.battlePower
  const first = teamEstimate(input.team, input.battle, required, input.scoring)
  if (!first) return { kind: "unknown" }

  let second: Extract<QuestBattleEstimate, { kind: "ready" }>["second"] = null
  if (!first.clears || first.marginal) {
    const team = input.buildHardRulesTeam()
    const estimate = sameMembers(team, input.team)
      ? null
      : teamEstimate(team, input.battle, required, input.scoring)
    if (estimate) {
      second = {
        ...estimate,
        team,
        givenUp: team.badges.flatMap((badge, index) =>
          badge.kind === "notMet" || badge.kind === "noEligible"
            ? [{ index, breakers: team.breakers[index] ?? [] }]
            : []
        ),
      }
    }
  }

  const neither = !first.clears && !second?.clears
  const better =
    second && second.power > first.power
      ? { estimate: second, team: second.team }
      : { estimate: first, team: input.team }
  const capGains = neither
    ? better.team.members
        .filter((member) => !member.featured && !member.atCap)
        .flatMap((member) => {
          const gain = input.gainAtCap(member.unitId)
          return gain !== null && gain > 0
            ? [{ unitId: member.unitId, gain }]
            : []
        })
        .toSorted((a, b) => b.gain - a.gain)
        .slice(0, CAP_GAINS_SHOWN)
    : []
  return {
    kind: "ready",
    required,
    first,
    second,
    shortfall:
      neither && required > 0 ? 1 - better.estimate.power / required : null,
    capGains,
  }
}

/** A battle row's verdict: "pending" while data loads (a dash), "unknown" without battle power. */
export type QuestVerdict = "clears" | "close" | "fails" | "unknown" | "pending"

export function questVerdict(
  estimate: QuestBattleEstimate | null | undefined
): QuestVerdict {
  if (!estimate) return "pending"
  if (estimate.kind === "unknown") return "unknown"
  if (!estimate.first.clears) return "fails"
  return estimate.first.marginal ? "close" : "clears"
}

export type QuestProjection = {
  score: QuestScore
  medals: number
  /** Projected medals per battle, in battle order (0 for a battle not projected as won). */
  battleMedals: number[]
}

/**
 * The projected quest (design D4): for each battle the better of its entered score and its estimate
 * (the first estimate when it clears, else the second), else nothing; scored by `scoreQuest`, so the
 * rewards read it unchanged. With `replays` false (the battles are closed) an entered score with a
 * medal is final. Logging a partial score while attempts remain no longer lowers the projection
 * (Quest audit S1). Never stored.
 */
/** Which end of an estimate's range a projection takes: "least" is 3 medals with no Lightning
 *  Victory and only the sure objectives, "most" a full Lightning Victory with every objective kept. */
export type EstimateBound = "least" | "most"

/** A 3-medal clear by the estimate's first clearing team, else null: at most with full Lightning
 *  Victory and every kept objective, at least with none and only the sure objectives. */
function estimatedEntry(
  estimate: QuestBattleEstimate | undefined,
  scoring: QuestScoring,
  bound: EstimateBound
): QuestBattleEntry | null {
  if (estimate?.kind !== "ready") return null
  const clear = estimate.first.clears
    ? estimate.first
    : estimate.second?.clears
      ? estimate.second
      : null
  if (!clear) return null
  return bound === "most"
    ? {
        medals: MAX_MEDALS,
        lightning: scoring.maxPointsForLightningVictory,
        objectives: clear.objectives,
      }
    : { medals: MAX_MEDALS, lightning: 0, objectives: clear.sureObjectives }
}

export function projectQuest(
  battles: readonly QuestBattle[],
  entries: Readonly<Record<number, QuestBattleEntry | undefined>>,
  estimates: ReadonlyMap<number, QuestBattleEstimate>,
  crates: readonly { number: number; points: number }[],
  scoring: QuestScoring,
  replays = true,
  bound: EstimateBound = "most"
): QuestProjection {
  const projected: Record<number, QuestBattleEntry> = {}
  const pointsOf = (battle: QuestBattle, entry: QuestBattleEntry) =>
    scoreQuest([battle], { [battle.number]: entry }, [], scoring).total
  const battleMedals = battles.map((battle) => {
    const entry = entries[battle.number]
    const entered = entry && entry.medals > 0 ? entry : null
    if (entered && !replays) {
      projected[battle.number] = entered
      return Math.min(entered.medals, MAX_MEDALS)
    }
    const estimated = estimatedEntry(
      estimates.get(battle.number),
      scoring,
      bound
    )
    const best =
      entered && estimated
        ? pointsOf(battle, entered) >= pointsOf(battle, estimated)
          ? entered
          : estimated
        : (entered ?? estimated)
    if (!best) return 0
    projected[battle.number] = best
    return Math.min(best.medals, MAX_MEDALS)
  })
  const medals = battleMedals.reduce((sum, count) => sum + count, 0)
  return {
    score: scoreQuest(battles, projected, crates, scoring),
    medals,
    battleMedals,
  }
}

export type QuestCalibrationSample = { E: number; B: number; cleared: boolean }

/**
 * The power ratio the fewest samples contradict (design D5): a clear contradicts r when E < r × B, a
 * failure when E ≥ r × B. The tied range's median is returned; null with fewer than 5 samples.
 */
export function calibrateQuestPowerRatio(
  samples: readonly QuestCalibrationSample[]
): number | null {
  const usable = samples.filter((sample) => sample.B > 0)
  if (usable.length < MIN_CALIBRATION_SAMPLES) return null
  const ratios = [
    ...new Set(usable.map((sample) => sample.E / sample.B)),
  ].toSorted((a, b) => a - b)
  // Contradictions only change at a sample's E ÷ B, so test each and just past it.
  const candidates = [
    ...new Set(ratios.flatMap((ratio) => [ratio, ratio * (1 + 1e-9)])),
  ].toSorted((a, b) => a - b)
  const contradictions = (ratio: number) =>
    usable.filter((sample) =>
      sample.cleared
        ? sample.E < ratio * sample.B
        : sample.E >= ratio * sample.B
    ).length
  const counts = candidates.map(contradictions)
  const fewest = Math.min(...counts)
  const best = candidates.filter((_, index) => counts[index] === fewest)
  const low = required(best[0], "the lowest best ratio")
  const high = required(best.at(-1), "the highest best ratio")
  return (low + high) / 2
}

/** A margin at or above this reads "clears easily" (audit E1). */
const EASY_MARGIN = 1

/** Whether a team clears with room to spare (margin at least 100%). */
export function clearsEasily(team: { clears: boolean; margin: number }) {
  return team.clears && team.margin >= EASY_MARGIN
}

/** A team's verdict against a battle: fails, close (marginal), clears easily, or clears. */
export function estimateVerdict(
  team: Pick<QuestTeamEstimate, "clears" | "margin" | "marginal">
): "fails" | "close" | "easy" | "clears" {
  if (!team.clears) return "fails"
  if (team.marginal) return "close"
  return clearsEasily(team) ? "easy" : "clears"
}

const VERDICT_RANK: Record<QuestVerdict, number> = {
  clears: 2,
  close: 1,
  fails: 0,
  unknown: -1,
  pending: -1,
}

/** Without estimates, the role pick stays when the team keeps at least this share of the power. */
const ROLE_POWER_SHARE = 0.95

/**
 * Whether the suggested team keeps its role pick (feedback round 4, like the LE team suggestions'
 * support swap): the role only breaks ties, so the team with it stays when its verdict is as good
 * as the strongest team's and it still clears (when both fail, the strongest shows how close the
 * battle is). Without estimates, it stays when it keeps 95% of the strongest team's power, or when
 * power is unknown.
 */
export function keepsRolePick(
  withRole: { team: QuestTeam; estimate: QuestBattleEstimate | null },
  strongest: { team: QuestTeam; estimate: QuestBattleEstimate | null }
): boolean {
  const roleVerdict = questVerdict(withRole.estimate)
  const strongestVerdict = questVerdict(strongest.estimate)
  if (VERDICT_RANK[roleVerdict] >= 0 && VERDICT_RANK[strongestVerdict] >= 0) {
    return (
      roleVerdict !== "fails" &&
      VERDICT_RANK[roleVerdict] >= VERDICT_RANK[strongestVerdict]
    )
  }
  const rolePower = withRole.team.totalPower
  const strongestPower = strongest.team.totalPower
  if (rolePower === null || strongestPower === null) return true
  return rolePower >= ROLE_POWER_SHARE * strongestPower
}
