import { useTranslation } from "react-i18next"

import { resourceLabel } from "@/entities/goal-farming"
import type { EstimateResourceId } from "@/entities/goal-farming"
import { useGoalCatalog } from "@/features/goal-planning"

/** Names a still-needed resource of an event track: the upgrade's name, or "<unit> shards". */
export function useEventResourceLabel() {
  const { t } = useTranslation(["common", "upgrades", "characters", "dailies"])
  const { upgradesById, charactersById } = useGoalCatalog()
  return (id: EstimateResourceId) => {
    const fallback = resourceLabel(
      id,
      upgradesById,
      charactersById ?? new Map()
    )
    if (id.startsWith("mythic-shard:")) {
      const unitId = id.slice("mythic-shard:".length)
      return t("goals.campaignEvents.mythicShards", {
        unit: t(`characters:${unitId}`, { defaultValue: fallback }),
      })
    }
    if (id.startsWith("shard:")) {
      const unitId = id.slice("shard:".length)
      return t("dailies:resource.shards", {
        unit: t(`characters:${unitId}`, { defaultValue: fallback }),
      })
    }
    return t(`upgrades:${id}`, { defaultValue: fallback })
  }
}
