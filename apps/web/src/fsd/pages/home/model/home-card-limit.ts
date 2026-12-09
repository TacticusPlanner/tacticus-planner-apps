/** How many items Home's list cards (Daily raids, Your projects) show before "Show N more": the
 *  same count in each, fewer on a phone, where the cards stack in one column. */
const HOME_CARD_LIMIT = { desktop: 5, mobile: 3 } as const

export function homeCardLimit(isMobile: boolean): number {
  return isMobile ? HOME_CARD_LIMIT.mobile : HOME_CARD_LIMIT.desktop
}

/** Upcoming events' rows before "Show N more": the phone count on desktop too, because there the
 *  card shares its column with the Legendary Event card above it, and the column should end about
 *  level with Daily raids and Your projects beside it. */
export const UPCOMING_EVENTS_LIMIT: number = HOME_CARD_LIMIT.mobile
