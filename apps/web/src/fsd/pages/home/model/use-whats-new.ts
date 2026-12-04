import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import {
  safeStorage,
  storageKeys,
  storedPreference,
  useNow,
  useStoredPreference,
} from "@/shared/lib"
import { latestUpdateQuery } from "@/shared/userjot"
import type { LatestUpdate } from "@/shared/userjot"

import { parseDismissedUpdateId, selectWhatsNewUpdate } from "./whats-new"

const WHATS_NEW_DISMISSED = storedPreference("dismissed", "whatsNewUpdate")
const PROJECT_ID = import.meta.env.VITE_USERJOT_PROJECT_ID ?? ""

/** The changelog post Home should show (see `selectWhatsNewUpdate`), and a call that hides it on
 *  this device, for a dismiss or once the post is opened. */
export function useWhatsNewUpdate(): {
  update: LatestUpdate | null
  hide: (updateId: string) => void
} {
  const { data } = useQuery({
    ...latestUpdateQuery(PROJECT_ID),
    enabled: PROJECT_ID.length > 0,
  })
  const nowMs = useNow(60 * 60_000)
  const [dismissedId, setDismissedId] = useStoredPreference(
    WHATS_NEW_DISMISSED,
    parseDismissedUpdateId
  )
  // Read once: the provider writes it when a post opens, and the card hides itself on open anyway.
  const [lastOpenedId] = useState(() =>
    safeStorage.get(storageKeys.userjotLastOpenedUpdate)
  )
  return {
    update: selectWhatsNewUpdate(data, nowMs, dismissedId, lastOpenedId),
    hide: setDismissedId,
  }
}
