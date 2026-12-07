import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "@workspace/ui/lib/toast"

import { usePlanningSettings } from "@/entities/planning-setting"
import type { UnitTilePart } from "@/entities/legendary-event"

import { unitTileViewOf, withUnitTileSetting } from "./unit-tile-preferences"

/** The account's Legendary Event unit tile view, read and written through the user settings so it
 *  applies on every device; `loading` while the settings load, `failed` when that read failed. A
 *  failed write shows the settings toast. */
export function useUnitTileView() {
  const { t } = useTranslation("legendaryEvents")
  const { settings, loading, failed, save } = usePlanningSettings()
  const setPart = (part: UnitTilePart, shown: boolean) =>
    save(withUnitTileSetting(settings, part, shown)).catch(() => {
      toast.error(t("runInputs.toasts.error"))
    })
  const { legendaryEventTileHidden } = settings
  const view = useMemo(
    () => unitTileViewOf({ legendaryEventTileHidden }),
    [legendaryEventTileHidden]
  )
  return { view, loading, failed, setPart }
}
