import { useMemo, useState } from "react"

import { linkCandidates } from "@/entities/goal"
import type { GoalDetail } from "@/entities/goal"

import { rankAt } from "@workspace/game-domain"

import { linkedRankEndBeyond } from "./goal-spec-builder"
import type { LinkedRankEnd, UpgradeRanges } from "./goal-spec-builder"

type Range = { start: number; end: number }

const overlaps = (left: Range | null | undefined, right: Range) =>
  !!left && left.start < right.end && right.start < left.end

/** The candidates a new Upgrade goal links to by default: those whose span overlaps its range (the
 *  implicit link, made visible). A Rank goal's span reaches one rank further when it ends partway
 *  through a rank. */
export function defaultUpgradeLinks(
  candidates: readonly GoalDetail[],
  ranges: UpgradeRanges
): string[] {
  return candidates
    .filter(({ config: { rank, ability } }) =>
      rank
        ? overlaps(ranges.rankRange, {
            start: rank.start,
            end:
              rank.endPointFive || rank.endAppliedUpgrades > 0
                ? rank.end + 1
                : rank.end,
          })
        : ability
          ? overlaps(ranges.activeRange, {
              start: ability.activeStart,
              end: ability.activeEnd,
            }) ||
            overlaps(ranges.passiveRange, {
              start: ability.passiveStart,
              end: ability.passiveEnd,
            })
          : false
    )
    .map((goal) => goal.goalId)
}

/** The Rank targets of the selected links, in candidate order. */
export function linkedRankTargets(
  candidates: readonly GoalDetail[],
  selected: readonly string[]
): LinkedRankEnd[] {
  return candidates.flatMap((goal) =>
    selected.includes(goal.goalId) && goal.config.rank ? [goal.config.rank] : []
  )
}

/** An edited Upgrade goal's "Counts toward" as its quantities read it: the candidates (none for another
 *  goal type), the selected Rank targets, and the end past its own rank range's end they reach to (null
 *  without a range or when none reaches further). */
export function upgradeLinkReach(
  detail: Pick<GoalDetail, "goalType" | "entityType" | "entityId">,
  inFlight: readonly GoalDetail[],
  selected: readonly string[],
  rankRangeEnd: number | null | undefined
): {
  candidates: GoalDetail[]
  targets: LinkedRankEnd[]
  reachesTo: LinkedRankEnd | null
} {
  const candidates =
    detail.goalType === "Upgrade" ? linkCandidates(inFlight, detail) : []
  const targets = linkedRankTargets(candidates, selected)
  return {
    candidates,
    targets,
    reachesTo:
      rankRangeEnd == null
        ? null
        : linkedRankEndBeyond(rankAt(rankRangeEnd), targets),
  }
}

/** "Counts toward" for the create form: the unit's in-flight Rank (or MoW Ability) goals, and which the
 *  new Upgrade goal links to. Until the owner picks, the ones overlapping the range; a pick holds for the
 *  unit it was made on. */
export function useUpgradeLinks(
  inFlight: readonly GoalDetail[],
  unit: { entityType: string; entityId: string },
  ranges: UpgradeRanges
) {
  const { entityType, entityId } = unit
  const candidates = useMemo(
    () => linkCandidates(inFlight, { entityType, entityId }),
    [inFlight, entityType, entityId]
  )
  const [pick, setPick] = useState<{ entityId: string; ids: string[] } | null>(
    null
  )
  const selected =
    pick && pick.entityId === entityId
      ? pick.ids.filter((id) => candidates.some((goal) => goal.goalId === id))
      : defaultUpgradeLinks(candidates, ranges)
  return {
    candidates,
    selected,
    onChange: (ids: string[]) => setPick({ entityId, ids }),
  }
}
