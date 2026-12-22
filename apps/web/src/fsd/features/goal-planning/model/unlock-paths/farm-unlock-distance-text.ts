import type { TFunction } from "i18next"

import { farmUnlockDistance } from "./farm-unlock-distance"
import type { FarmUnlockPath } from "./farm-unlock-paths"

/** A locked node's distance in words: "7 battles to go", "during the campaign event" or "needs 3
 *  medals". */
export function farmUnlockDistanceText(
  t: TFunction,
  path: FarmUnlockPath
): string {
  const distance = farmUnlockDistance(path)
  switch (distance.kind) {
    case "event": {
      return t("goals.estimate.unlockDuringEvent")
    }
    case "medals": {
      return t("goals.estimate.unlockNeedsMedals")
    }
    case "campaign": {
      const count = distance.battles
      return distance.started
        ? t("goals.estimate.battlesToGo", { count })
        : t("goals.estimate.battlesToGoNotStarted", { count })
    }
  }
}
