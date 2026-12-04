/** An in-game promo code Home shows until it expires. */
export interface HomePromoCode {
  readonly code: string
  /** The last day the code can be redeemed, in the player's local time; the banner is gone from
   *  the start of the next day. Leave it out while the expiry isn't known. */
  readonly lastDay?: Date
}

/** The codes Home shows now. Add one here; it hides itself once its last day has passed. */
export const HOME_PROMO_CODES: readonly HomePromoCode[] = [
  // Live now, valid for a week from Monday 7 December.
  { code: "ZAPSPLANNA", lastDay: new Date(2026, 11, 13) },
]

/** Whether `promo` can still be redeemed at `now` (local time). */
export function isPromoCodeActive(promo: HomePromoCode, now: Date): boolean {
  if (!promo.lastDay) return true
  const endsAt = new Date(promo.lastDay)
  endsAt.setDate(endsAt.getDate() + 1)
  return now < endsAt
}

/** The codes to show at `now`: still active and not dismissed on this device. */
export function visiblePromoCodes(
  codes: readonly HomePromoCode[],
  dismissed: readonly string[],
  now: Date
): HomePromoCode[] {
  return codes.filter(
    (promo) => !dismissed.includes(promo.code) && isPromoCodeActive(promo, now)
  )
}

/** The stored list of dismissed codes; anything else a different build wrote reads as none. */
export function parseDismissedPromoCodes(stored: unknown): string[] {
  return Array.isArray(stored)
    ? stored.filter((code): code is string => typeof code === "string")
    : []
}
