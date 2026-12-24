import { teamClearEstimate } from "./clear-estimate"
import type {
  ClearEstimate,
  ClearEstimateConfig,
  ClearEstimateRoster,
} from "./clear-estimate"
import { ownedCoverageFactor } from "./objective-factors"
import { SUGGESTION_TEAM_SIZE } from "./team-size"

/** The power the curve is read at: every depth of the estimate rises with it. */
const readPower = (estimate: ClearEstimate | null) =>
  estimate ? estimate.power * estimate.balanceFactor : 0

/**
 * The team that goes deepest from `candidates` (strongest first): their first five, except where an
 * objective factor lowers a team of those five. Then the same team with its last member swapped for
 * the first owned candidate that lifts the factor is estimated too, and the stronger reading wins.
 * Without the swap, an upgrade that brings one more unit of that objective into the first five would
 * lower the result. Every pick of a lane's strongest team goes through here.
 */
export function strongestTeam<T extends { id: string }>(
  candidates: readonly T[],
  battlePowers: readonly number[],
  roster: ClearEstimateRoster,
  config: ClearEstimateConfig
): { members: T[]; estimate: ClearEstimate | null } {
  const estimated = (members: T[]) => ({
    members,
    estimate: teamClearEstimate(
      members.map(({ id }) => id),
      battlePowers,
      roster,
      config
    ),
  })
  const factorOf = (members: readonly T[]) =>
    ownedCoverageFactor(
      members.map(({ id }) => id),
      roster,
      config.coverageFactors
    )
  const first = estimated(candidates.slice(0, SUGGESTION_TEAM_SIZE))
  const factor = factorOf(first.members)
  if (factor === 1) return first
  const kept = first.members.slice(0, -1)
  const outsider = candidates
    .slice(SUGGESTION_TEAM_SIZE)
    .find(
      (candidate) =>
        roster.has(candidate.id) && factorOf([...kept, candidate]) > factor
    )
  if (!outsider) return first
  const mixed = estimated([...kept, outsider])
  return readPower(mixed.estimate) > readPower(first.estimate) ? mixed : first
}
