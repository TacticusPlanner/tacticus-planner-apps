/**
 * Orders "Goals for this team": the featured hero first, then the units with goals, then the rest,
 * each group keeping the team's order, so the units being worked on are read first.
 */
export function orderByGoals<T extends { featured: boolean }>(
  units: readonly T[],
  hasGoals: (unit: T) => boolean
): T[] {
  const rank = (unit: T) => (unit.featured ? 0 : hasGoals(unit) ? 1 : 2)
  // `toSorted` is stable, so each group keeps the team's order.
  return units.toSorted((a, b) => rank(a) - rank(b))
}
