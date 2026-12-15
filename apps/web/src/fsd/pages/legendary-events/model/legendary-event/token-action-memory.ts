import { safeStorage, storageKeys } from "@/shared/lib"

/**
 * The depths a Stop here set (per account, in local storage): the Next token card's, and a whole
 * battle's on the progress grid (apps#1102). Where it also marked the battle's cells, Clear marks on
 * that battle puts the depth back too (LE audit 4, R4); either way Close the gap never offers the
 * battle to that team again while its depth is the one Stop here set. Kept per event, run, lane and
 * battle; the newest few events only.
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
  /** False when it marked no cell (another team of the lane reached the battle): Clear marks on the
   *  battle leaves the depth alone. Absent on entries saved before apps#1102, which all marked. */
  cellsMarked?: boolean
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

const eventEntries = (all: MarkDepthsByEvent, eventId: string) =>
  Array.isArray(all[eventId]) ? (all[eventId] ?? []) : []

/** The depth a Stop here set on this battle, removed from memory (Clear marks or Undo used it).
 *  With `markedOnly`, only one that also marked the battle's cells (Clear marks). */
export function takeMarkDepth(
  eventId: string,
  battle: Pick<MarkDepth, "run" | "laneId" | "battleIndex">,
  { markedOnly = false }: { markedOnly?: boolean } = {}
): MarkDepth | undefined {
  const all = loadAll()
  const current = eventEntries(all, eventId)
  const found = current.find((entry) => sameBattle(entry, battle))
  if (!found || (markedOnly && found.cellsMarked === false)) return undefined
  saveAll({
    ...all,
    [eventId]: current.filter((entry) => !sameBattle(entry, battle)),
  })
  return found
}

/** The depths Stop here set during this run of the event, oldest first. */
function runMarkDepths(eventId: string, run: number): MarkDepth[] {
  return eventEntries(loadAll(), eventId).filter((entry) => entry.run === run)
}

/**
 * Per team id, the battle a Stop here this run ended it before, while its stored depth for the run
 * is still the one that Stop here set (a later depth change by hand drops it). Read by Close the gap
 * (apps#1102).
 */
export function stoppedTeamBattles(
  eventId: string,
  run: number,
  storedDepthOf: (teamId: string) => number | null
): Map<string, number> {
  const stopped = new Map<string, number>()
  for (const entry of runMarkDepths(eventId, run)) {
    if (storedDepthOf(entry.teamId) === entry.depth)
      stopped.set(entry.teamId, entry.battleIndex)
  }
  return stopped
}
