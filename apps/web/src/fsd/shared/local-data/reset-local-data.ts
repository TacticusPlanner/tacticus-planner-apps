import { catalogDbName, closeGameCatalogDb } from "@workspace/game-catalog"
import { closePlayerDataDb, playerDataDbName } from "@workspace/player-data"

/**
 * How a reset of the device's local data went:
 * - `deleted`: both databases are gone; reload and the app downloads everything again.
 * - `blocked`: another open planner tab holds a database open. The delete stays queued and
 *   `finished` resolves once that tab closes it, so the page can reload then.
 * - `stuck`: a delete neither finished nor reported a blocker in time, or failed. Reloading frees
 *   this page's own connections and usually lets the browser finish it.
 */
export type LocalDataResetOutcome =
  | { status: "deleted" }
  | { status: "blocked" | "stuck"; finished: Promise<void> }

type DeleteAnswer = "deleted" | "blocked" | "stuck"

type ResetDeps = {
  indexedDB: IDBFactory | undefined
  /** Closes this tab's connections for good, so it neither blocks the delete nor reopens the
   *  databases before the reload. */
  closeConnections: () => void
  databaseNames: readonly string[]
  /** How long a delete may stay silent (no success, no blocker) before the reset gives up on it. */
  timeoutMs: number
}

// A function so `indexedDB` is looked up when a reset runs, not when the module loads.
const defaultDeps = (): ResetDeps => ({
  indexedDB: globalThis.indexedDB,
  closeConnections: () => {
    closePlayerDataDb()
    closeGameCatalogDb()
  },
  databaseNames: [playerDataDbName, catalogDbName],
  timeoutMs: 8000,
})

/**
 * Asks the browser to delete one database. `answer` settles on the first thing the browser says
 * (or the timeout); `finished` resolves when the delete actually goes through, which after a
 * blocker can be much later. A delete request stays queued until then, so it is never re-issued.
 */
function requestDelete(
  factory: IDBFactory,
  name: string,
  timeoutMs: number
): { answer: Promise<DeleteAnswer>; finished: Promise<void> } {
  let answer!: (value: DeleteAnswer) => void
  let finish!: () => void
  const answered = new Promise<DeleteAnswer>((resolve) => {
    answer = resolve
  })
  const finished = new Promise<void>((resolve) => {
    finish = resolve
  })
  const timer = setTimeout(() => answer("stuck"), timeoutMs)
  try {
    const request = factory.deleteDatabase(name)
    request.addEventListener("success", () => {
      clearTimeout(timer)
      answer("deleted")
      finish()
    })
    request.addEventListener("blocked", () => {
      clearTimeout(timer)
      answer("blocked")
    })
    request.addEventListener("error", () => {
      clearTimeout(timer)
      answer("stuck")
    })
  } catch {
    // Some browsers throw synchronously when storage is disabled (private modes, policies).
    clearTimeout(timer)
    answer("stuck")
  }
  return { answer: answered, finished }
}

/**
 * Deletes the planner's data stored on this device (the player-data and game-catalog databases) so
 * the next page load downloads both again from the server. Sign-in (MSAL's cache) and device
 * preferences live in Web Storage, which this never touches, so the user stays signed in.
 *
 * The app registers no service worker and keeps nothing in Cache Storage, so there is nothing
 * else to clear. Never rejects and never waits longer than `timeoutMs` for an answer.
 */
export async function resetLocalData(
  deps: Partial<ResetDeps> = {}
): Promise<LocalDataResetOutcome> {
  const { indexedDB, closeConnections, databaseNames, timeoutMs } = {
    ...defaultDeps(),
    ...deps,
  }
  try {
    closeConnections()
  } catch {
    // A connection that can't even be closed is no reason not to try the delete.
  }
  if (!indexedDB) return { status: "deleted" }

  const requests = databaseNames.map((name) =>
    requestDelete(indexedDB, name, timeoutMs)
  )
  const answers = await Promise.all(requests.map((request) => request.answer))
  if (answers.every((answer) => answer === "deleted")) {
    return { status: "deleted" }
  }
  const finished = Promise.all(requests.map((request) => request.finished))
  return {
    status: answers.includes("blocked") ? "blocked" : "stuck",
    finished: finished.then(() => undefined),
  }
}

/** Reloads the page; the app then syncs player data and the game catalog from scratch. */
export function reloadPage() {
  window.location.reload()
}
