/**
 * Keeps the cards under Today's plan where the player sees them when a sync changes the plan.
 *
 * On one or two tracks those cards sit below the plan, so a plan that gets shorter (raids done) or
 * longer (Bonus raids taking its place at the energy limit) moved them while the player was looking
 * at them. The plan area keeps the difference to itself instead: `reserve` leaves the freed height
 * at its end, `clip` shows only as much of the longer list as fits, with a control for the rest.
 */
export type PlanAreaHold = {
  kind: "reserve" | "clip"
  /** The plan area's height while it is held. */
  height: number
  /** The height its content takes on its own. */
  naturalHeight: number
}

/** A move this small is left alone: hiding a list's last line for it would be worse. */
const IGNORED_MOVE = 16
/** A clipped area still shows its title and first rows. */
const MIN_CLIPPED_HEIGHT = 288
/** The strip with "Show all N" over a clipped list's end, on a phone: a clip must hide more than that. */
const SHOW_ALL_STRIP_HEIGHT = 92
/** Freed height is kept only up to this share of the screen, so a sync never leaves it empty. */
const MAX_RESERVED_SHARE = 2 / 3

/**
 * How to hold the plan area after its content changed, or null to let it take its own height.
 * `before` and `after` are where the first card below it starts, measured from the top of the
 * screen: as the player last saw it, and as the new content would place it.
 */
export function planAreaHold({
  after,
  before,
  naturalHeight,
  viewportHeight,
}: {
  after: number
  before: number
  naturalHeight: number
  viewportHeight: number
}): PlanAreaHold | null {
  const move = after - before
  if (Math.abs(move) <= IGNORED_MOVE) return null
  if (move > 0) {
    // The cards were below the screen already, so they move unseen. A plan above the screen can
    // grow there: scrolling along with it keeps the cards in place (`usePlanAreaHold`).
    if (before <= 0 || before >= viewportHeight) return null
    const height = Math.max(naturalHeight - move, MIN_CLIPPED_HEIGHT)
    return naturalHeight - height > SHOW_ALL_STRIP_HEIGHT
      ? { kind: "clip", height, naturalHeight }
      : null
  }
  // Cards from below the screen need to stay just out of it, not where they were.
  const reserved = Math.min(before, viewportHeight) - after
  if (reserved <= IGNORED_MOVE) return null
  if (reserved > viewportHeight * MAX_RESERVED_SHARE) return null
  return { kind: "reserve", height: naturalHeight + reserved, naturalHeight }
}

/**
 * Whether the hold can go without the player seeing anything move: the first card below, `top` from
 * the top of the screen, is under its bottom edge with the hold and without it.
 */
export function canReleaseHold(
  hold: PlanAreaHold,
  top: number,
  viewportHeight: number
): boolean {
  return Math.min(top, top + hold.naturalHeight - hold.height) >= viewportHeight
}
