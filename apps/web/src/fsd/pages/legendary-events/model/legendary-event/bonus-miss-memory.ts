import { safeStorage, storageKeys } from "@/shared/lib"

/**
 * The bonus attempts a team didn't clear (per account, in local storage): the Next token card's
 * Didn't clear on a battle past the team's estimate (spec: bonus attempts). The card and Close the
 * gap no longer offer the team that battle or a later one this run. Kept per event and run; the
 * newest few events only.
 */
export interface BonusMiss {
  run: number
  laneId: string
  battleIndex: number
  teamId: string
}

const STORAGE_KEY = storageKeys.userLegendaryEventBonusMisses
const MAX_EVENTS = 10

type BonusMissesByEvent = Record<string, BonusMiss[]>

function loadAll(): BonusMissesByEvent {
  const raw = safeStorage.get(STORAGE_KEY)
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    return typeof parsed === "object" &&
      parsed !== null &&
      !Array.isArray(parsed)
      ? (parsed as BonusMissesByEvent)
      : {}
  } catch {
    return {}
  }
}

const eventEntries = (all: BonusMissesByEvent, eventId: string) =>
  Array.isArray(all[eventId]) ? (all[eventId] ?? []) : []

function saveEvent(eventId: string, entries: readonly BonusMiss[]) {
  const others = Object.fromEntries(
    Object.entries(loadAll()).filter(([id]) => id !== eventId)
  )
  // Re-inserted last, so the record's key order runs from least to most recently written.
  const all = entries.length === 0 ? others : { ...others, [eventId]: entries }
  const kept = Object.entries(all).slice(-MAX_EVENTS)
  if (kept.length === 0) safeStorage.remove(STORAGE_KEY)
  else safeStorage.set(STORAGE_KEY, JSON.stringify(Object.fromEntries(kept)))
}

const sameAttempt = (a: BonusMiss, b: BonusMiss) =>
  a.run === b.run &&
  a.laneId === b.laneId &&
  a.battleIndex === b.battleIndex &&
  a.teamId === b.teamId

/** Remembers a bonus attempt the team didn't clear. */
export function rememberBonusMiss(eventId: string, miss: BonusMiss): void {
  const current = eventEntries(loadAll(), eventId)
  saveEvent(eventId, [
    ...current.filter((entry) => !sameAttempt(entry, miss)),
    miss,
  ])
}

/** Forgets a remembered miss (the toast's Undo). */
export function forgetBonusMiss(eventId: string, miss: BonusMiss): void {
  const current = eventEntries(loadAll(), eventId)
  saveEvent(
    eventId,
    current.filter((entry) => !sameAttempt(entry, miss))
  )
}

/** Per team id, the earliest battle (0-based) a bonus attempt of the team failed in this run. */
export function bonusMissBattles(
  eventId: string,
  run: number
): Map<string, number> {
  const missed = new Map<string, number>()
  for (const entry of eventEntries(loadAll(), eventId)) {
    if (entry.run !== run) continue
    const known = missed.get(entry.teamId)
    if (known === undefined || entry.battleIndex < known)
      missed.set(entry.teamId, entry.battleIndex)
  }
  return missed
}
