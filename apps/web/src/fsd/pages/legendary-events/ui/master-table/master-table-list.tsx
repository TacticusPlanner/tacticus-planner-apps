import { useTranslation } from "react-i18next"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"

import type {
  MasterTableRow,
  MasterTableUnitSet,
} from "@/entities/legendary-event"
import { numberFormat } from "@/shared/lib"
import { EntityIcon } from "@/shared/ui"

import { MasterTableUnit } from "./master-table-parts"
import { useCellLanes } from "../../model/master-table/use-cell-lanes"

/**
 * The mobile card list (design D5): per unit its portrait, name, rarity and rank and total, then
 * one line per selected event ("Lysander · 5,774 · 5 objectives", In teams "· 1 team · Gamma").
 */
export function MasterTableList({
  rows,
  eventIds,
  unitSet,
  unitName,
  eventName,
  noTeamEventIds = [],
}: {
  rows: readonly MasterTableRow[]
  eventIds: readonly string[]
  /** In teams: events without a complete team, left out of the cards (the notice names them). */
  noTeamEventIds?: readonly string[]
  unitSet: MasterTableUnitSet
  unitName: (unitId: string) => string
  eventName: (eventId: string) => string
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const lanesOf = useCellLanes()
  // Under In teams, events without a complete team are left out of every card: the notice above
  // the list already names them, and a line per card made the page ~6,400px (LE audit 3, M1).
  const shownEventIds = eventIds.filter(
    (eventId) => !noTeamEventIds.includes(eventId)
  )
  return (
    <ul className="flex min-w-0 flex-col gap-2" data-testid="master-table-list">
      {rows.map((row, index) => (
        <li
          className="flex min-w-0 flex-col gap-2 rounded-xl border bg-card p-3"
          data-testid={
            index === 0 ? "master-table-first-row" : "master-table-row"
          }
          data-unit={row.unitId}
          key={row.unitId}
        >
          <div className="flex min-w-0 items-center justify-between gap-2">
            <MasterTableUnit name={unitName(row.unitId)} row={row} />
            <span
              className="shrink-0 font-semibold tabular-nums"
              data-testid="master-table-total"
            >
              {number.format(row.total)}
            </span>
          </div>
          <ul className="flex min-w-0 flex-col gap-0.5 text-sm text-muted-foreground">
            {shownEventIds.map((eventId) => {
              const cell = row.cells[eventId]
              const detail =
                unitSet === "inTeams"
                  ? [
                      t("masterTable.cell.teams", {
                        count: cell?.teamCount ?? 0,
                      }),
                      ...(cell && cell.laneIds.length > 0
                        ? [lanesOf(cell)]
                        : []),
                    ]
                  : [
                      t("masterTable.cell.objectives", {
                        count: cell?.objectivesCount ?? 0,
                      }),
                    ]
              return (
                <li
                  className="flex min-w-0 items-center gap-1.5"
                  data-event={eventId}
                  data-testid="master-table-event-line"
                  key={eventId}
                >
                  {/* The event's portrait before its name, as on the desktop header (D6). */}
                  <EntityIcon
                    alt=""
                    className="shrink-0 rounded-full"
                    size="icon"
                    src={characterIcon(eventId as UnitId)}
                  />
                  <span className="truncate">
                    {[
                      eventName(eventId),
                      number.format(cell?.points ?? 0),
                      ...detail,
                    ].join(" · ")}
                  </span>
                </li>
              )
            })}
          </ul>
        </li>
      ))}
    </ul>
  )
}
