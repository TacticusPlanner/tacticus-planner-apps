import { safeStorage, storageKeys } from "@/shared/lib"
import { fetchLatestUpdate } from "@/shared/userjot"

import type { UserJotOpenTarget } from "./userjot-targets"

/** The last post the Changelog entry point opened directly, so a dot that stays lit for another
 *  reason (a reply on the user's own post) does not reopen the same post every time. */
export const LAST_OPENED_UPDATE_KEY = storageKeys.userjotLastOpenedUpdate

/** The newest changelog post's id, from the public feed the widget reads (see `fetchLatestUpdate`). */
export async function fetchLatestUpdateId(
  projectId: string,
  fetchImpl: typeof fetch = fetch
): Promise<string | null> {
  return (await fetchLatestUpdate(projectId, fetchImpl))?.id ?? null
}

/** Home without unread activity. With it, the newest post when it is not the one this entry point
 *  last opened. Once that post was opened, the unread count (which also counts replies and status
 *  changes on the user's own posts) most likely comes from a notification, so Notifications opens.
 *  The Updates list when the newest post is unknown. */
export function changelogTarget(
  hasUnread: boolean,
  latestId: string | null,
  lastOpenedId: string | null
): UserJotOpenTarget {
  if (!hasUnread) return { to: "home" }
  if (!latestId) return { to: "updates" }
  return latestId === lastOpenedId
    ? { to: "notifications" }
    : { to: "updates", updateId: latestId }
}

function readLastOpenedUpdateId(): string | null {
  return safeStorage.get(LAST_OPENED_UPDATE_KEY)
}

function rememberOpenedUpdateId(id: string) {
  // Storage unavailable (private mode): the post may open again next time, which is harmless.
  safeStorage.set(LAST_OPENED_UPDATE_KEY, id)
}

/** Where the Changelog entry point opens: Home without unread activity, otherwise the newest post
 *  (remembered once opened), falling back to the Updates list when the feed cannot be read. */
export async function resolveChangelogTarget(
  hasUnread: boolean,
  projectId: string | undefined,
  fetchImpl: typeof fetch = fetch
): Promise<UserJotOpenTarget> {
  if (!hasUnread) return { to: "home" }
  if (!projectId) return { to: "updates" }
  const latestId = await fetchLatestUpdateId(projectId, fetchImpl).catch(
    () => null
  )
  const target = changelogTarget(hasUnread, latestId, readLastOpenedUpdateId())
  if ("updateId" in target) rememberOpenedUpdateId(target.updateId)
  return target
}
