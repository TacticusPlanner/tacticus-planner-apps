/**
 * `current` with each of the `restored` goals back where it stood in `previous`: right after the nearest
 * goal that was ahead of it and is still in the order, or first when there is none. Goals moved or added
 * since keep their place.
 */
export function restoredOrder(
  current: readonly string[],
  previous: readonly string[],
  restored: readonly string[]
): string[] {
  const returning = new Set(restored)
  const next = current.filter((goalId) => !returning.has(goalId))
  // In their earlier order, so a goal can follow another one that was just put back.
  for (const [index, goalId] of previous.entries()) {
    if (!returning.has(goalId) || !current.includes(goalId)) continue
    const ahead = previous
      .slice(0, index)
      .findLast((earlier) => next.includes(earlier))
    next.splice(ahead === undefined ? 0 : next.indexOf(ahead) + 1, 0, goalId)
  }
  return next
}
