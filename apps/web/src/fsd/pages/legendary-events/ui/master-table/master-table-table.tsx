import { useTranslation } from "react-i18next"
import { ArrowDown } from "lucide-react"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { cn } from "@workspace/ui/lib/utils"
import { Badge } from "@workspace/ui/components/badge"
import { Pressable } from "@workspace/ui/components/pressable"

import type {
  MasterTableRow,
  MasterTableUnitSet,
} from "@/entities/legendary-event"
import { EntityIcon, HintTrigger } from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

import { MasterTableCellObjectives } from "./master-table-objectives"
import { MasterTableUnit } from "./master-table-parts"
import { useCellLanes } from "../../model/master-table/use-cell-lanes"
import { rowDetailTotal } from "../../model/master-table/master-table.view-model"
import type { EventObjectives } from "../../model/master-table/use-event-objectives"

/** What an event without teams shows in In teams instead of zeros. */
const NO_TEAMS = "—"

/**
 * The desktop table (design D5): the unit column stays visible while the table scrolls
 * horizontally inside its container; a Total group (points, objectives) follows, then one group
 * per selected event headed by its unit's portrait and name: points, then the objectives the unit
 * meets per lane (In teams: its teams). Clicking an event header sorts by
 * that event; clicking Total restores the default order.
 */
export function MasterTableTable({
  rows,
  eventIds,
  unitSet,
  sort,
  onSortChange,
  unitName,
  eventName,
  noTeamEventIds = [],
  objectives,
}: {
  rows: readonly MasterTableRow[]
  eventIds: readonly string[]
  /** In teams: events without a complete team, collapsed to one narrow column of dashes. */
  noTeamEventIds?: readonly string[]
  /** Each event's objectives by lane. */
  objectives: Readonly<Record<string, EventObjectives>>
  unitSet: MasterTableUnitSet
  sort: string | null
  onSortChange: (eventId: string | null) => void
  unitName: (unitId: string) => string
  eventName: (eventId: string) => string
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const lanesOf = useCellLanes()
  const detailLabel =
    unitSet === "inTeams"
      ? t("masterTable.columns.teams")
      : t("masterTable.columns.objectives")
  const sticky = "sticky left-0 z-10 bg-card"
  // Events without a team (In teams) collapse to one narrow column of dashes (LE audit 3, M3).
  const shownEventIds = eventIds.filter(
    (eventId) => !noTeamEventIds.includes(eventId)
  )
  const header = (
    key: string | null,
    label: React.ReactNode,
    testId: string
  ) => (
    // Sorts like its Points sub-header, which alone shows the sort (arrow and aria-sort), since
    // that column holds the sorted values: one sort is announced once.
    <th
      className="border-b border-l px-3 py-2 text-left font-medium"
      colSpan={2}
      scope="colgroup"
    >
      <Pressable
        className="inline-flex items-center gap-2 rounded-md hover:text-foreground"
        data-testid={testId}
        onClick={() => onSortChange(key)}
      >
        {label}
      </Pressable>
    </th>
  )

  return (
    <div
      className="max-w-full min-w-0 overflow-x-auto rounded-xl border"
      data-testid="master-table-scroll"
    >
      <table className="w-max min-w-full text-sm" data-testid="master-table">
        <thead className="text-muted-foreground">
          <tr>
            <th
              className={cn(sticky, "border-b px-3 py-2 text-left font-medium")}
              rowSpan={2}
              scope="col"
            >
              {t("masterTable.columns.unit")}
            </th>
            {header(
              null,
              t("masterTable.columns.total"),
              "master-table-sort-total"
            )}
            {eventIds.map((eventId) =>
              noTeamEventIds.includes(eventId) ? (
                <NoTeamsHeader
                  eventId={eventId}
                  key={eventId}
                  name={eventName(eventId)}
                />
              ) : (
                <EventHeader
                  eventId={eventId}
                  header={header}
                  key={eventId}
                  name={eventName(eventId)}
                />
              )
            )}
          </tr>
          <tr className="text-xs">
            {[null, ...shownEventIds].map((eventId) => (
              <SubHeaders
                detailLabel={detailLabel}
                eventKey={eventId ?? "total"}
                key={eventId ?? "total"}
                onSort={() => onSortChange(eventId)}
                sorted={sort === eventId}
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const totalDetail = rowDetailTotal(row, eventIds, unitSet)
            return (
              <tr
                className="border-b last:border-b-0"
                data-testid={
                  index === 0 ? "master-table-first-row" : "master-table-row"
                }
                data-unit={row.unitId}
                key={row.unitId}
              >
                <th
                  className={cn(sticky, "px-3 py-2 text-left font-normal")}
                  scope="row"
                >
                  <MasterTableUnit name={unitName(row.unitId)} row={row} />
                </th>
                <td
                  className="border-l px-3 py-2 text-right font-semibold tabular-nums"
                  data-testid="master-table-total"
                >
                  {number.format(row.total)}
                </td>
                <td className="px-3 py-2 text-right text-muted-foreground tabular-nums">
                  {number.format(totalDetail)}
                </td>
                {eventIds.map((eventId) => {
                  const cell = row.cells[eventId]
                  const eventObjectives = objectives[eventId]
                  if (noTeamEventIds.includes(eventId)) {
                    return (
                      <td
                        aria-label={t("masterTable.noTeamsCell")}
                        className="border-l p-2 text-center text-muted-foreground"
                        data-event={eventId}
                        data-testid="master-table-cell-points"
                        key={`${eventId}-points`}
                      >
                        {NO_TEAMS}
                      </td>
                    )
                  }
                  return [
                    <td
                      className="border-l px-3 py-2 text-right tabular-nums"
                      data-event={eventId}
                      data-testid="master-table-cell-points"
                      key={`${eventId}-points`}
                    >
                      {number.format(cell?.points ?? 0)}
                    </td>,
                    <td
                      className="px-3 py-2 text-right text-muted-foreground tabular-nums"
                      data-event={eventId}
                      data-testid="master-table-cell-detail"
                      key={`${eventId}-detail`}
                    >
                      {cell && unitSet === "inTeams" ? (
                        <span className="inline-flex items-center gap-1.5">
                          {number.format(cell.teamCount)}
                          {cell.laneIds.length > 0 ? (
                            <Badge variant="outline">{lanesOf(cell)}</Badge>
                          ) : null}
                        </span>
                      ) : (
                        <span className="flex items-center justify-between gap-3">
                          {cell && eventObjectives ? (
                            <MasterTableCellObjectives
                              cell={cell}
                              objectives={eventObjectives}
                            />
                          ) : null}
                          <span className="ml-auto">
                            {number.format(cell?.objectivesCount ?? 0)}
                          </span>
                        </span>
                      )}
                    </td>,
                  ]
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function EventHeader({
  eventId,
  name,
  header,
}: {
  eventId: string
  name: string
  header: (
    key: string | null,
    label: React.ReactNode,
    testId: string
  ) => React.ReactNode
}) {
  return header(
    eventId,
    <span className="inline-flex items-center gap-2 text-foreground">
      <EntityIcon
        size="icon"
        alt=""
        className="shrink-0 rounded-full"
        src={characterIcon(eventId as UnitId)}
      />
      <span className="max-w-32 truncate">{name}</span>
    </span>,
    `master-table-sort-${eventId}`
  )
}

/** An event without a team under In teams: one narrow column headed by its portrait (named in a
 *  hint) and "No teams" (LE audit 3, M3). */
function NoTeamsHeader({ eventId, name }: { eventId: string; name: string }) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <th
      className="border-b border-l p-2 text-center align-bottom font-normal"
      data-event={eventId}
      data-testid="master-table-no-teams-head"
      rowSpan={2}
      scope="col"
    >
      <span className="inline-flex flex-col items-center gap-0.5 text-xs">
        {/* The portrait is all that tells these columns apart, so it names its event in a hint
            and as its accessible name (ui-style-guide rule 6). */}
        <HintTrigger label={name}>
          <EntityIcon
            size="icon"
            alt=""
            className="shrink-0 rounded-full"
            src={characterIcon(eventId as UnitId)}
          />
        </HintTrigger>
        {t("masterTable.noTeamsHead")}
      </span>
    </th>
  )
}

/** Points (sorting by the group, as its header does: LE audit 3, M3) and the detail column. */
function SubHeaders({
  detailLabel,
  eventKey,
  onSort,
  sorted,
}: {
  detailLabel: string
  eventKey: string
  onSort: () => void
  sorted: boolean
}) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <>
      <th
        aria-sort={sorted ? "descending" : "none"}
        className="border-b border-l px-3 py-1 text-right font-normal"
        data-event={eventKey}
        scope="col"
      >
        <Pressable
          className="inline-flex items-center gap-1 rounded-md hover:text-foreground"
          onClick={onSort}
        >
          {sorted ? (
            <ArrowDown aria-hidden="true" className="size-icon-sm" />
          ) : null}
          {t("masterTable.columns.points")}
        </Pressable>
      </th>
      <th className="border-b px-3 py-1 text-right font-normal" scope="col">
        {detailLabel}
      </th>
    </>
  )
}
