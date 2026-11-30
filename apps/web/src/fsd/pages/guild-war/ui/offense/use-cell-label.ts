import { useTranslation } from "react-i18next"

import { COLUMN_SIDES } from "../../lib/battlefield"
import type { GridCell } from "../../lib/battlefield"
import type { GuildWarSeason } from "../../lib/season"
import { useGuildWarNames } from "../../model/use-guild-war-names"

/** "Bunker, row 2 left": a zone and the cell it sits in (the zone alone without a cell). */
export function useCellLabel() {
  const { t } = useTranslation("guildWar")
  const { zoneName } = useGuildWarNames()
  return (
    season: GuildWarSeason | undefined,
    zoneId: string,
    cell: GridCell | null
  ) => {
    const zone = zoneName(season, zoneId)
    if (!cell) return zone
    return t("target.cell", {
      zone,
      row: cell.row,
      side: t(`target.sides.${COLUMN_SIDES[cell.column] ?? "middle"}`),
    })
  }
}

/** "Row 2 left": a battlefield cell on its own. */
export function useLocationLabel() {
  const { t } = useTranslation("guildWar")
  return (cell: GridCell) =>
    t("target.locationCell", {
      row: cell.row,
      side: t(`target.sides.${COLUMN_SIDES[cell.column] ?? "middle"}`),
    })
}
