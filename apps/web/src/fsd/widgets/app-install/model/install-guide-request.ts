import { useEffect, useRef } from "react"

const listeners = new Set<() => void>()

/** Asks the mounted account control to open the install guide (navigation search's Install app
 *  action). Does nothing when no account control is mounted, such as for a guest. */
export function requestInstallGuide(): void {
  for (const listener of listeners) listener()
}

/** Opens the install guide when `requestInstallGuide` is called, while the caller is mounted. */
export function useInstallGuideRequest(onRequest: () => void): void {
  const latest = useRef(onRequest)
  useEffect(() => {
    latest.current = onRequest
  })
  useEffect(() => {
    const listener = () => latest.current()
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }, [])
}
