import { useState } from "react"

/** Which of the page's sections and events are open, by key. */
export type OfferOpenState = {
  isOpen: (key: string, byDefault: boolean) => boolean
  setOpen: (key: string, open: boolean) => void
}

const NONE: ReadonlyMap<string, boolean> = new Map()

/**
 * What the player opened and closed, kept while `filters` stays the same: a new search or filter
 * starts over from what is open by default, a new sort or new prices keep the page as it is.
 */
export function useOfferOpenState(filters: string): OfferOpenState {
  const [state, setState] = useState({ filters, chosen: NONE })
  const chosen = state.filters === filters ? state.chosen : NONE
  return {
    isOpen: (key, byDefault) => chosen.get(key) ?? byDefault,
    setOpen: (key, open) =>
      setState((current) => ({
        filters,
        chosen: new Map(
          current.filters === filters ? current.chosen : NONE
        ).set(key, open),
      })),
  }
}
