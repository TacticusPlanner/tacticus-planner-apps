import { safeStorage, storageKeys } from "@/shared/lib"

/**
 * The depths a token's Stop here set while it also marked the battle's cells (per account, in local
 * storage), so Clear marks on that battle puts the depth back too (LE audit 4, R4). Kept per event,
 * run, lane and battle; the newest few events only.
 */
export interface MarkDepth {
  run: number
  laneId: string
  battleIndex: number
  teamId: string
  /** The depth the action set. */
  depth: number
  /** The run's stored depth before it, or null for the estimate. */
  previous: number | null
}

const STORAGE_KEY = storageKeys.userLegendaryEventMarkDepths
const MAX_EVENTS = 10

type MarkDepthsByEvent = Record<string, MarkDepth[]>

function loadAll(): MarkDepthsByEvent {
  const raw = safeStorage.get(STORAGE_KEY)
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    return typeof parsed === "object" &&
      parsed !== null &&
      !Array.isArray(parsed)
      ? (parsed as MarkDepthsByEvent)
      : {}
  } catch {
    return {}
  }
}

function saveAll(all: MarkDepthsByEvent) {
  const kept = Object.entries(all)
    .filter(([, entries]) => entries.length > 0)
    .slice(-MAX_EVENTS)
  if (kept.length === 0) safeStorage.remove(STORAGE_KEY)
  else safeStorage.set(STORAGE_KEY, JSON.stringify(Object.fromEntries(kept)))
}

const sameBattle = (
  entry: Pick<MarkDepth, "run" | "laneId" | "battleIndex">,
  other: Pick<MarkDepth, "run" | "laneId" | "battleIndex">
) =>
  entry.run === other.run &&
  entry.laneId === other.laneId &&
  entry.battleIndex === other.battleIndex

/** Remembers the depth a Stop here set on a battle it marked (the latest per battle wins). */
export function rememberMarkDepth(eventId: string, entry: MarkDepth): void {
  const all = loadAll()
  const { [eventId]: current = [], ...others } = all
  saveAll({
    ...others,
    [eventId]: [
      ...(Array.isArray(current) ? current : []).filter(
        (other) => !sameBattle(other, entry)
      ),
      entry,
    ],
  })
}

/** The depth a Stop here set on this battle, removed from memory (Clear marks or Undo used it). */
export function takeMarkDepth(
  eventId: string,
  battle: Pick<MarkDepth, "run" | "laneId" | "battleIndex">
): MarkDepth | undefined {
  const all = loadAll()
  const current = Array.isArray(all[eventId]) ? (all[eventId] ?? []) : []
  const found = current.find((entry) => sameBattle(entry, battle))
  if (!found) return undefined
  saveAll({
    ...all,
    [eventId]: current.filter((entry) => !sameBattle(entry, battle)),
  })
  return found
}
