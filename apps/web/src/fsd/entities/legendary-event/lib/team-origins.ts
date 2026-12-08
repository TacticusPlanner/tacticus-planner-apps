import { safeStorage, storageKeys } from "@/shared/lib"

/** Where a team came from, as this device remembers it (LE audit 4, X1). */
export type StoredTeamOrigin = "wizard" | "suggestion" | "manual"

const STORAGE_KEY = storageKeys.userLegendaryEventTeamOrigins
/** Enough for every team of a few events; the oldest entries go first. */
const MAX_TEAMS = 200

function loadAll(): Record<string, StoredTeamOrigin> {
  const raw = safeStorage.get(STORAGE_KEY)
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    return typeof parsed === "object" &&
      parsed !== null &&
      !Array.isArray(parsed)
      ? (parsed as Record<string, StoredTeamOrigin>)
      : {}
  } catch {
    return {}
  }
}

const keyOf = (eventId: string, teamId: string) => `${eventId}:${teamId}`

/** Remembers how a team was made, so deleting it later can say (analytics only). */
export function rememberTeamOrigin(
  eventId: string,
  teamId: string,
  origin: StoredTeamOrigin
): void {
  const key = keyOf(eventId, teamId)
  // Re-added last, so the newest teams are the ones kept.
  const kept = [
    ...Object.entries(loadAll()).filter(([entry]) => entry !== key),
    [key, origin] as const,
  ]
  safeStorage.set(
    STORAGE_KEY,
    JSON.stringify(Object.fromEntries(kept.slice(-MAX_TEAMS)))
  )
}

/** How a team was made, or "unknown" when this device didn't see it made; forgets it. */
export function takeTeamOrigin(
  eventId: string,
  teamId: string
): StoredTeamOrigin | "unknown" {
  const all = loadAll()
  const key = keyOf(eventId, teamId)
  const origin = all[key]
  if (origin === undefined) return "unknown"
  const others = Object.entries(all).filter(([entry]) => entry !== key)
  if (others.length === 0) safeStorage.remove(STORAGE_KEY)
  else safeStorage.set(STORAGE_KEY, JSON.stringify(Object.fromEntries(others)))
  return origin
}
