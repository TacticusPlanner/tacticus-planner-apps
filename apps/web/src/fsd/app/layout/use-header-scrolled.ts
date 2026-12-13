import { useSyncExternalStore } from "react"

/** Past this many pixels the header shrinks... */
const SHRINK_AT_PX = 48
/** ...and it grows back only near the top, so the 1rem it gives up can't flip it straight back. */
const GROW_AT_PX = 8

let scrolled = false

function readScrolled(): boolean {
  const y = window.scrollY
  scrolled = scrolled ? y > GROW_AT_PX : y > SHRINK_AT_PX
  return scrolled
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("scroll", onChange, { passive: true })
  return () => window.removeEventListener("scroll", onChange)
}

/** Whether the page has scrolled far enough for the phone header to shrink to its compact row. */
export function useHeaderScrolled(): boolean {
  return useSyncExternalStore(subscribe, readScrolled, () => false)
}
