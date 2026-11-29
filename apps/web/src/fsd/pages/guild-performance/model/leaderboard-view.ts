/** Places for damages sorted high to low; equal damages share a place (3,100,000, 2,480,000, 2,480,000 → 1, 2, 2). */
export function placements(damages: readonly number[]): number[] {
  return damages.map((damage, index) => {
    const first = damages.findIndex((other) => other === damage)
    return (first === -1 ? index : first) + 1
  })
}

/** A row's bar: its share of the card's top hit, in percent. */
export const shareOfBest = (damage: number, best: number) =>
  best > 0 ? Math.round((damage / best) * 100) : 0
