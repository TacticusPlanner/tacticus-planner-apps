import { useSyncExternalStore } from "react"

/**
 * Whether this page is on its way to the API's sign-in, or signing out of its session. MSAL reports its own redirects through
 * `inProgress`; this covers the ones it does not make (spec: sign-in-sessions).
 */
let leaving = false
const listeners = new Set<() => void>()

export function setLeavingPage(next: boolean) {
  if (leaving === next) return
  leaving = next
  listeners.forEach((listener) => listener())
}

export function isLeavingPage(): boolean {
  return leaving
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useLeavingPage(): boolean {
  return useSyncExternalStore(subscribe, isLeavingPage)
}
