import { useCallback } from "react"
import { useTranslation } from "react-i18next"

/**
 * An upgrade's name in the player's language, from the catalog's English one. The names load on their
 * own: until they arrive the catalog's name shows, so opening a goal never waits on them.
 */
export function useUpgradeLabel(): (
  id: string,
  catalogLabel: string
) => string {
  const { t } = useTranslation("upgrades", { useSuspense: false })
  return useCallback(
    (id, catalogLabel) => t(id, { defaultValue: catalogLabel }),
    [t]
  )
}
