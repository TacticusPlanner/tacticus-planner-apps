import type { UnitId } from "@workspace/game-domain"

/** A character that can be picked: its power, and how much each point of it counts in a fight. */
export type ByHandCandidate = { id: UnitId; power: number; multiplier: number }

/** Steps the power limit is split into while searching. */
const POWER_STEPS = 60

type Joined = {
  unit: ByHandCandidate
  previous: Joined | null
  size: number
  power: number
  effective: number
}

/**
 * The team of up to `slots` characters that fights best while its summed power stays within
 * `limit`: the most effective power (power × multiplier), scaled by `balance` for the share its
 * strongest member holds. Characters are added weakest first, so each one is the team's strongest
 * when it joins, and per team size and power step only the most effective team is kept. Empty when
 * no character fits.
 */
export function bestTeamWithin(
  limit: number,
  slots: number,
  candidates: readonly ByHandCandidate[],
  balance: (topShare: number) => number
): ByHandCandidate[] {
  const units = candidates
    .filter((unit) => unit.power > 0 && unit.power <= limit)
    .toSorted((a, b) => a.power - b.power)
  const stepOf = (power: number) => Math.floor((power / limit) * POWER_STEPS)
  /** By team size, then by power step. */
  const kept = Array.from({ length: slots }, () => new Map<number, Joined>())
  let best: { pick: Joined; value: number } | null = null
  for (const unit of units) {
    const joined = [null, ...kept.slice(0, -1).flatMap((s) => [...s.values()])]
      .map((previous): Joined => ({
        unit,
        previous,
        size: (previous?.size ?? 0) + 1,
        power: (previous?.power ?? 0) + unit.power,
        effective: (previous?.effective ?? 0) + unit.power * unit.multiplier,
      }))
      .filter((pick) => pick.power <= limit)
    for (const pick of joined) {
      const value = pick.effective * balance(unit.power / pick.power)
      if (!best || value > best.value) best = { pick, value }
      const step = stepOf(pick.power)
      const teams = kept[pick.size - 1]
      const known = teams?.get(step)
      if (!known || pick.effective > known.effective) teams?.set(step, pick)
    }
  }
  const team: ByHandCandidate[] = []
  for (let pick = best?.pick ?? null; pick; pick = pick.previous)
    team.push(pick.unit)
  return team
}
