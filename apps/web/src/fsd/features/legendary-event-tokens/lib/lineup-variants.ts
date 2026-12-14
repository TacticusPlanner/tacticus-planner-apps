import type {
  LegendaryEvent,
  LegendaryEventLaneId,
  LegendaryEventMission,
  LegendaryEventMissionRef,
  LegendaryEventTeam,
  LegendaryEventUnit,
} from "@/entities/legendary-event"

import { missionSwapPath } from "./lineup-swaps"
import type { LineupSwap, SwapStep } from "./lineup-swaps"
import type { LineupVariant } from "./mission-order"
import type { PlannedToken } from "./token-plan"

/** What the swaps read from the token plan's mission source. */
interface VariantSource {
  unitsById: ReadonlyMap<string, LegendaryEventUnit>
}

/** A lane's estimator as the token plan reads it for swaps. */
interface SwapEstimator {
  team: (memberUnitIds: readonly string[]) => { sureDepth?: number } | null
  unit?: (unitId: string) => { power: number } | null
  inputs?: { roster: ReadonlyMap<string, unknown> }
}

/** The member ids a token is played with: its team's, with the Missions order's swaps applied. */
export function lineupMemberIds(
  memberIds: readonly string[],
  swaps: readonly LineupSwap[] | undefined
): string[] {
  if (!swaps || swaps.length === 0) return [...memberIds]
  const byOut = new Map(swaps.map((swap) => [swap.out, swap.in]))
  return memberIds.map((id) => byOut.get(id) ?? id)
}

/** Whether two tokens are played with the same lineup (the Missions order's swaps). */
export function sameSwaps(
  a: Pick<PlannedToken, "lineupSwaps">,
  b: Pick<PlannedToken, "lineupSwaps">
): boolean {
  const key = (token: Pick<PlannedToken, "lineupSwaps">) =>
    (token.lineupSwaps ?? []).map((swap) => `${swap.out}>${swap.in}`).join()
  return key(a) === key(b)
}

/** The units a token is played with (its team's members, swaps applied), as the catalog knows them. */
export function lineupMembers(
  membersByTeam: ReadonlyMap<string, readonly string[]>,
  source: VariantSource,
  token: Pick<PlannedToken, "teamId" | "lineupSwaps">
): LegendaryEventUnit[] {
  return lineupMemberIds(
    membersByTeam.get(token.teamId) ?? [],
    token.lineupSwaps
  ).flatMap((id) => {
    const unit = source.unitsById.get(id)
    return unit ? [unit] : []
  })
}

/** Swap paths by estimator, then catalog, then team and mission: the plan is rebuilt on every tick
 *  and mark while the estimates and catalog stay the same objects. */
const pathCache = new WeakMap<
  object,
  WeakMap<object, Map<string, SwapStep[]>>
>()
const candidateCache = new WeakMap<object, WeakMap<object, string[]>>()

const missionKey = (mission: LegendaryEventMission) =>
  [
    mission.kind,
    "alliance" in mission ? mission.alliance : "",
    "damageType" in mission ? mission.damageType : "",
    "trait" in mission ? mission.trait : "",
  ].join(":")

function cached<T>(
  cache: WeakMap<object, WeakMap<object, T>>,
  first: object,
  second: object,
  build: () => T
): T {
  let inner = cache.get(first)
  if (!inner) {
    inner = new WeakMap()
    cache.set(first, inner)
  }
  let value = inner.get(second)
  if (value === undefined) {
    value = build()
    inner.set(second, value)
  }
  return value
}

/** The owned units of the catalog, strongest first (unit power, else catalog order). */
function rankedCandidates(
  estimator: SwapEstimator,
  roster: ReadonlyMap<string, unknown>,
  source: VariantSource
): string[] {
  return cached(candidateCache, estimator, source.unitsById, () =>
    [...source.unitsById.keys()]
      .filter((id) => roster.has(id))
      .map((id) => ({ id, power: estimator.unit?.(id)?.power ?? 0 }))
      .toSorted((a, b) => b.power - a.power)
      .map((entry) => entry.id)
  )
}

/**
 * The swapped lineups each token may be played with in the Missions order (spec: Missions order
 * swaps): only on a battle the team clears for sure by the estimate, and only lineups the estimate
 * still clears that battle with for sure. Each is aimed at one open mission the members affect.
 */
export function lineupVariants({
  source,
  event,
  estimates,
  teamById,
  sureDepthOf,
}: {
  source: VariantSource
  event: Pick<LegendaryEvent, LegendaryEventLaneId>
  estimates: Record<LegendaryEventLaneId, SwapEstimator>
  teamById: ReadonlyMap<
    string,
    Pick<LegendaryEventTeam, "id" | "memberUnitIds" | "objectiveIndexes">
  >
  /** The team's own estimated sure depth (null without an estimate). */
  sureDepthOf: (teamId: string) => number | null
}): (
  token: PlannedToken,
  open: readonly LegendaryEventMissionRef[]
) => LineupVariant[] {
  return (token, open) => {
    const team = teamById.get(token.teamId)
    const estimator = estimates[token.laneId]
    const roster = estimator.inputs?.roster
    const sure = sureDepthOf(token.teamId)
    if (!team || !roster || sure === null || sure <= token.battleIndex)
      return []
    const paths = cached(
      pathCache,
      estimator,
      source.unitsById,
      () => new Map<string, SwapStep[]>()
    )
    const candidateIds = rankedCandidates(estimator, roster, source)
    return open.flatMap((target) => {
      const key = [
        token.laneId,
        team.memberUnitIds.join(","),
        team.objectiveIndexes.join(","),
        missionKey(target.mission),
      ].join("|")
      let path = paths.get(key)
      if (!path) {
        path = missionSwapPath(
          {
            lane: event[token.laneId],
            unitsById: source.unitsById,
            candidateIds,
            sureDepthOf: (memberIds) =>
              estimator.team(memberIds)?.sureDepth ?? null,
          },
          {
            memberIds: team.memberUnitIds,
            objectiveIndexes: team.objectiveIndexes,
          },
          target.mission
        )
        paths.set(key, path)
      }
      return path
        .filter((step) => step.sureDepth > token.battleIndex)
        .map((step) => ({
          target,
          swaps: step.swaps,
          members: step.memberIds.flatMap((id) => {
            const unit = source.unitsById.get(id)
            return unit ? [unit] : []
          }),
        }))
    })
  }
}
