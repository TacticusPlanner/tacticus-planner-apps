import { useTranslation } from "react-i18next"
import type { BattleId } from "@workspace/game-domain"

import { farmUnlockDistanceText } from "./farm-unlock-distance-text"
import { useFarmUnlockPaths } from "./use-farm-unlock-paths"
import { useLockReasonText } from "./use-lock-reason-text"

/** A locked node that drops a resource, worded for a list: how far away it is and what else is in
 *  the way. */
export type LockedNode = {
  battleId: BattleId
  /** "7 battles to go", "during the campaign event" for an event node, or "needs 3 medals". */
  distance: string
  /** Every other blocker, one line each (Power Level, missing heroes, a campaign to clear first). */
  notes: readonly string[]
}

/**
 * Resolves a resource (an upgrade id or `shard:<unit>`) to the locked nodes that drop it, closest
 * first, with their distance and blockers as text — the "Unlocks at" answer for lists that can't
 * render Goals' own lock-reason controls (the material details popover).
 */
export function useLockedNodes(): (resourceId: string) => LockedNode[] {
  const { t } = useTranslation()
  const pathsOf = useFarmUnlockPaths()
  const reasonText = useLockReasonText()
  return (resourceId: string) =>
    pathsOf(resourceId).map((path) => {
      return {
        battleId: path.battleId,
        distance: farmUnlockDistanceText(t, path),
        notes: path.kind === "campaign" ? path.lockReasons.map(reasonText) : [],
      }
    })
}
