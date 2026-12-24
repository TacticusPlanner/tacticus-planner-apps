import { useSyncExternalStore } from "react"

import type { PlanRaidSettings } from "@/entities/planning-setting"

/** The raid settings picked with the Raids chips for this visit; the account's apply elsewhere. */
type VisitRaidOptions = Partial<PlanRaidSettings>

const NONE: VisitRaidOptions = {}
let current: VisitRaidOptions = NONE
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Replaces the options of this visit. They live in memory: a reload goes back to the account's. */
export function setVisitRaidOptions(options: VisitRaidOptions) {
  current = options
  for (const listener of listeners) listener()
}

export function useVisitRaidOptions(): VisitRaidOptions {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => NONE
  )
}
