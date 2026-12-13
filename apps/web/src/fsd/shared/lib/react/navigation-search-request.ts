import { useEffect } from "react"

type Listener = () => void

const listeners = new Set<Listener>()

/**
 * Asks the phone's Menu to open with its search field focused (Home's search field). The app
 * shell's Menu listens; nothing happens while none is mounted (desktop).
 */
export function requestNavigationSearch(): void {
  for (const listener of listeners) listener()
}

/** Runs `onRequest` each time something calls `requestNavigationSearch`. */
export function useNavigationSearchRequests(onRequest: Listener): void {
  useEffect(() => {
    listeners.add(onRequest)
    return () => {
      listeners.delete(onRequest)
    }
  }, [onRequest])
}
