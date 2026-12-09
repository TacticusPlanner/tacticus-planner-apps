/** A battle row shows this many enemy types, then a "+N" count. */
const ENEMIES_SHOWN = 3

/**
 * The enemy types a battle row shows and how many it leaves to a "+N" count: the first 3, or all of
 * them when only one more would be hidden (a "+1" takes the place of the portrait it stands for).
 */
export function visibleEnemies<T>(enemies: readonly T[]): {
  shown: readonly T[]
  hidden: number
} {
  if (enemies.length <= ENEMIES_SHOWN + 1) return { shown: enemies, hidden: 0 }
  return {
    shown: enemies.slice(0, ENEMIES_SHOWN),
    hidden: enemies.length - ENEMIES_SHOWN,
  }
}
