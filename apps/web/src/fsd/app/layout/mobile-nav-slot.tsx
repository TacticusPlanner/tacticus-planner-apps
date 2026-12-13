import type { ReactNode } from "react"

import { TruncatedText } from "@/shared/ui"

/**
 * One slot of the phone's floating bar (and its round More button): the icon on top, its label
 * below, centred in the pill. Every icon row has the same height, so a long label (a large font
 * scale, a long locale) never pushes its icon out of line with the others. `min-w-0` lets the label
 * truncate instead of widening the slot.
 */
export const MOBILE_NAV_SLOT_CLASS =
  "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-full px-0.5 text-xs outline-hidden focus-visible:ring-2 focus-visible:ring-ring"

/** A glyph's row, the same height in every slot, so every icon centres on one line. */
export function MobileNavIcon({ children }: { children: ReactNode }) {
  return (
    <span className="flex h-6 items-center" data-testid="mobile-nav-icon">
      {children}
    </span>
  )
}

/** A slot's label: always one line, cut off with an ellipsis (and a tooltip) when it doesn't fit. */
export function MobileNavLabel({ children }: { children: string }) {
  return (
    <TruncatedText className="max-w-full" data-testid="mobile-nav-label">
      {children}
    </TruncatedText>
  )
}
