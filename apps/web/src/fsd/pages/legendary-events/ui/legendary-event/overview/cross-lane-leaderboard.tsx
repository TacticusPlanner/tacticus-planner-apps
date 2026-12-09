import { useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { ArrowDown, ArrowUp, ArrowUpDown, Target } from "lucide-react"
import { Skeleton } from "@workspace/ui/components/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { Pressable } from "@workspace/ui/components/pressable"

import { crossLaneFigure } from "@/entities/legendary-event"
import type {
  CrossLaneLeaderboardRow,
  LeaderboardFigure,
  LegendaryEvent,
  LegendaryEventLaneId,
  LegendaryEventUnit,
} from "@/entities/legendary-event"
import { numberFormat } from "@/shared/lib"
import { ErrorAlert, HintTrigger, ObjectiveIcon } from "@/shared/ui"
import { useUnitFactionName, useUnitSearchNames } from "@/shared/unit-name"

import { LeaderboardControls } from "../leaderboard/leaderboard-controls"
import {
  LeaderboardEmptyBody,
  LeaderboardProgression,
  LeaderboardRankInfo,
  LeaderboardRankTile,
  LeaderboardRowActions,
  LeaderboardUnit,
} from "../leaderboard/leaderboard-parts"
import type { LeaderboardAddToTeam } from "../leaderboard/leaderboard-parts"
import { useCappedRows } from "../leaderboard/use-capped-rows"
import {
  crossLaneLeaderboardBody,
  leaderboardFigure,
  shownTeamUnitIds,
  useLeaderboardUnitName,
  useObjectiveChips,
} from "../../../model/legendary-event/leaderboard/leaderboard.view-model"
import type { ObjectiveChipGroup } from "../../../model/legendary-event/leaderboard/leaderboard.view-model"
import type {
  LeaderboardGoalsViewModel,
  LeaderboardViewModel,
  ProgressGridViewModel,
} from "../../../model/legendary-event/legendary-event-page.view-model"
import {
  nextCrossLaneSort,
  shownCrossLaneSort,
  sortCrossLaneRows,
} from "../../../model/legendary-event/overview/cross-lane-sort"
import type {
  CrossLaneSort,
  CrossLaneSortKey,
} from "../../../model/legendary-event/overview/cross-lane-sort"
import { clearLeaderboardFilters } from "../../../model/legendary-event/leaderboard/leaderboard-filters"
import {
  crossLaneLeaderboardCsv,
  useCopyLeaderboardCsv,
  useLeaderboardCsvText,
} from "../../../model/legendary-event/leaderboard/leaderboard-csv"

/**
 * The cross-lane Eligibility leaderboard (spec: one eligibility leaderboard on Teams): one row per
 * unit allowed on at least one of its lanes with each lane's figure ("—" where a lane disallows
 * it), each under the count of that lane's objectives it meets, ordered by their sum. Its lanes are the page's
 * shown lanes (one lane control for the page, audit X1). The
 * table's Progression, Rank and lane columns sort on a header press. Shares the controls bar and
 * its state with the lane leaderboards; the chips are grouped per lane.
 */
export function CrossLaneLeaderboard({
  event,
  leaderboard: state,
  progressGrid,
  layout,
  laneIds,
}: {
  event: LegendaryEvent
  leaderboard: LeaderboardViewModel
  progressGrid: ProgressGridViewModel
  layout: "table" | "list"
  /** The page's shown lanes. */
  laneIds: readonly LegendaryEventLaneId[]
}) {
  const [pickedSort, setSort] = useState<CrossLaneSort | null>(null)
  // A hidden lane's column can't show its sort.
  const sort = shownCrossLaneSort(pickedSort, laneIds)
  // Forget it too, so showing the lane again doesn't bring the old sort back.
  if (sort !== pickedSort) setSort(null)
  // The table's header sort orders the table only; the cards keep the default order.
  const tableSort = layout === "table" ? sort : null
  const leaderboard = state
  const { t, i18n } = useTranslation("legendaryEvents")
  const nameOf = useLeaderboardUnitName()
  const searchNamesOf = useUnitSearchNames()
  const factionNameOf = useUnitFactionName()
  const objectiveChips = useObjectiveChips()
  const ready = leaderboard.kind === "ready"
  const rosterAvailable = ready && leaderboard.rosterAvailable
  const figure = leaderboardFigure(leaderboard)
  const groups = objectiveChips(event, laneIds, progressGrid)
  const clearFilter = () => clearLeaderboardFilters(leaderboard)
  const clearSearch = () => leaderboard.onQueryChange("")
  const csvText = useLeaderboardCsvText(nameOf)
  const copyCsv = useCopyLeaderboardCsv()

  let body: ReactNode
  let onCopyCsv: (() => void) | undefined
  if (leaderboard.kind === "loading") {
    body = (
      <div data-testid="leaderboard-loading">
        <span className="sr-only">{t("leaderboard.loading")}</span>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    )
  } else if (leaderboard.kind === "unavailable") {
    body = (
      <ErrorAlert testId="leaderboard-unavailable">
        {t("leaderboard.error")}
      </ErrorAlert>
    )
  } else {
    const result = crossLaneLeaderboardBody(
      leaderboard.crossLaneRows,
      {
        query: leaderboard.query,
        searchNamesOf,
        factionNameOf,
        onlyUnlocked: rosterAvailable && leaderboard.onlyUnlocked,
        objectiveKeys: leaderboard.selectedObjectives,
        teamUnitIds: shownTeamUnitIds(leaderboard, laneIds),
        figure,
        nameOf,
        locale: i18n.language,
      },
      laneIds
    )
    if (result.kind === "rows") {
      const shown = sortCrossLaneRows(result.rows, tableSort, figure)
      onCopyCsv = () =>
        void copyCsv(
          crossLaneLeaderboardCsv(shown, {
            figure,
            laneIds,
            groups,
            text: csvText(figure),
          })
        )
    }
    body =
      result.kind === "rows" ? (
        layout === "table" ? (
          <CrossLaneTable
            laneIds={laneIds}
            figure={figure}
            goals={leaderboard.goals}
            groups={groups}
            nameOf={nameOf}
            onAddToTeam={leaderboard.onAddToTeam}
            onSort={(key) =>
              setSort((current) => nextCrossLaneSort(current, key))
            }
            rows={sortCrossLaneRows(result.rows, sort, figure)}
            sort={sort}
          />
        ) : (
          <CrossLaneList
            laneIds={laneIds}
            figure={figure}
            goals={leaderboard.goals}
            groups={groups}
            nameOf={nameOf}
            onAddToTeam={leaderboard.onAddToTeam}
            rows={result.rows}
          />
        )
      ) : (
        <LeaderboardEmptyBody
          body={result}
          onClearFilter={clearFilter}
          onClearSearch={clearSearch}
        />
      )
  }

  return (
    <section
      aria-labelledby="legendary-event-overview-leaderboard-title"
      className="flex min-w-0 flex-col gap-3"
      data-testid="legendary-event-overview-leaderboard"
    >
      <div className="flex items-center gap-1">
        <h2
          className="text-lg font-semibold"
          id="legendary-event-overview-leaderboard-title"
        >
          {t("leaderboard.title")}
        </h2>
        <LeaderboardRankInfo crossLane={true} />
      </div>
      <LeaderboardControls
        goals={leaderboard.goals}
        groups={groups}
        onCopyCsv={onCopyCsv}
        progressAvailable={!ready || leaderboard.progressAvailable}
        rosterAvailable={!ready || rosterAvailable}
        state={leaderboard}
      />
      {body}
    </section>
  )
}

/** Add to new team on the Overview (design D5): one item per lane allowing the unit, in lane
 *  order, each naming its lane. */
function crossLaneAddToTeam(
  row: CrossLaneLeaderboardRow,
  laneIds: readonly LegendaryEventLaneId[],
  onAddToTeam:
    ((unitId: string, laneId: LegendaryEventLaneId) => void) | undefined
): LeaderboardAddToTeam | undefined {
  if (!onAddToTeam) return undefined
  return {
    laneIds: laneIds.filter((laneId) => row.lanes[laneId]),
    nameLane: true,
    onSelect: (laneId) => onAddToTeam(row.unit.id, laneId),
  }
}

/** The lane's objectives for one row as a count ("3/5"), with each objective's icon and whether
 *  the unit meets it in the hint (audit T6: a row of tiny icons was hard to read). An objective's
 *  satisfaction is a unit property, so `satisfiedKeys` is exact per lane. Nothing for a lane that
 *  disallows the unit. */
function LaneObjectives({
  row,
  laneId,
  groups,
}: {
  row: CrossLaneLeaderboardRow
  laneId: LegendaryEventLaneId
  groups: readonly ObjectiveChipGroup[]
}) {
  const { t } = useTranslation("legendaryEvents")
  if (!row.lanes[laneId]) return null
  const chips = groups.find((group) => group.laneId === laneId)?.chips ?? []
  if (chips.length === 0) return null
  const met = chips.filter((chip) => row.satisfiedKeys.includes(chip.key))
  const metNames = met.map((chip) => chip.label).join(", ")
  return (
    <HintTrigger
      className="gap-1 text-xs text-muted-foreground tabular-nums"
      data-testid="leaderboard-lane-objectives"
      hint={
        <ul className="flex flex-col gap-1">
          {chips.map((chip) => {
            const isMet = row.satisfiedKeys.includes(chip.key)
            return (
              <li
                className="flex items-center gap-1.5"
                data-met={isMet}
                data-testid="leaderboard-objective"
                key={chip.key}
              >
                {chip.icon ? (
                  <ObjectiveIcon icon={chip.icon} muted={!isMet} />
                ) : null}
                {t(
                  isMet
                    ? "leaderboard.objectiveMet"
                    : "leaderboard.objectiveNotMet",
                  { objective: chip.label }
                )}
              </li>
            )
          })}
        </ul>
      }
      label={t("leaderboard.crossLane.objectivesLabel", {
        lane: t(`lanes.${laneId}`),
        met: met.length,
        total: chips.length,
        names: metNames || t("leaderboard.crossLane.objectivesNone"),
      })}
    >
      <Target aria-hidden className="size-icon-sm" />
      <span data-testid="leaderboard-lane-objective-count">
        {t("leaderboard.objectiveCount", {
          cleared: met.length,
          total: chips.length,
        })}
      </span>
    </HintTrigger>
  )
}

/** A lane figure cell's text and accessible name. */
function useLaneFigure(figure: LeaderboardFigure) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  return (row: CrossLaneLeaderboardRow, laneId: LegendaryEventLaneId) => {
    const value = crossLaneFigure(row, laneId, figure)
    const lane = t(`lanes.${laneId}`)
    return value === undefined
      ? {
          text: t("leaderboard.crossLane.notAllowed"),
          label: t("leaderboard.crossLane.notAllowedLabel", { lane }),
        }
      : {
          text: number.format(value),
          label: t("leaderboard.crossLane.laneFigure", {
            lane,
            points: number.format(value),
          }),
        }
  }
}

/** A sortable column heading: a button naming the column, with `aria-sort` on the cell. */
function SortHead({
  sortKey,
  sort,
  onSort,
  label,
  className,
  rowSpan,
}: {
  sortKey: CrossLaneSortKey
  sort: CrossLaneSort | null
  onSort: (key: CrossLaneSortKey) => void
  label: string
  className?: string
  rowSpan?: number
}) {
  const direction = sort?.key === sortKey ? sort.direction : undefined
  const Icon =
    direction === "desc"
      ? ArrowDown
      : direction === "asc"
        ? ArrowUp
        : ArrowUpDown
  return (
    <TableHead
      aria-sort={
        direction === "desc"
          ? "descending"
          : direction === "asc"
            ? "ascending"
            : "none"
      }
      className={className}
      rowSpan={rowSpan}
    >
      <Pressable
        className="inline-flex items-center gap-1 rounded-sm hover:text-foreground"
        data-sort={sortKey}
        data-testid="leaderboard-sort"
        onClick={() => onSort(sortKey)}
      >
        {label}
        <Icon
          aria-hidden
          className={direction ? "size-icon-sm" : "size-icon-sm opacity-40"}
        />
      </Pressable>
    </TableHead>
  )
}

function CrossLaneTable({
  rows,
  groups,
  figure,
  nameOf,
  goals,
  onAddToTeam,
  laneIds,
  sort,
  onSort,
}: {
  rows: readonly CrossLaneLeaderboardRow[]
  groups: readonly ObjectiveChipGroup[]
  figure: LeaderboardFigure
  nameOf: (unit: LegendaryEventUnit) => string
  goals: LeaderboardGoalsViewModel
  onAddToTeam?: (unitId: string, laneId: LegendaryEventLaneId) => void
  laneIds: readonly LegendaryEventLaneId[]
  sort: CrossLaneSort | null
  onSort: (key: CrossLaneSortKey) => void
}) {
  const { t } = useTranslation("legendaryEvents")
  const laneFigure = useLaneFigure(figure)
  return (
    <div className="max-h-144 min-w-0 overflow-y-auto rounded-lg border">
      <Table data-testid="cross-lane-table">
        <TableHeader className="sticky top-0 z-10 bg-card">
          {/* One subheader row: the figure names the group of lane columns (audit T6). */}
          <TableRow>
            <TableHead rowSpan={2}>{t("leaderboard.unit")}</TableHead>
            <SortHead
              label={t("leaderboard.rarity")}
              onSort={onSort}
              rowSpan={2}
              sort={sort}
              sortKey="progression"
            />
            <SortHead
              label={t("leaderboard.rank")}
              onSort={onSort}
              rowSpan={2}
              sort={sort}
              sortKey="rank"
            />
            {/* "Remaining points" / "Points per battle" heads the lane columns as a real group
                header, not a caption (LE audit 3, T5). */}
            <TableHead
              className="h-8 border-b text-center"
              colSpan={laneIds.length}
              data-testid="leaderboard-figure-head"
            >
              {t(`leaderboard.${figure}Points`)}
            </TableHead>
          </TableRow>
          <TableRow>
            {laneIds.map((laneId) => (
              <SortHead
                className="text-right"
                key={laneId}
                label={t(`lanes.${laneId}`)}
                onSort={onSort}
                sort={sort}
                sortKey={laneId}
              />
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow
              data-ownership={row.ownership}
              data-testid="leaderboard-row"
              data-unit={row.unit.id}
              key={row.unit.id}
            >
              <TableCell className="max-w-64">
                <span className="flex min-w-0 items-center gap-1">
                  <LeaderboardUnit
                    goalLines={goals.badgeLines(row.unit.id)}
                    name={nameOf(row.unit)}
                    previewed={goals.previewed.has(row.unit.id)}
                    row={row}
                  />
                  <LeaderboardRowActions
                    name={nameOf(row.unit)}
                    onCreateGoal={() => goals.onCreateGoal(row.unit.id, null)}
                    addToTeam={crossLaneAddToTeam(row, laneIds, onAddToTeam)}
                  />
                </span>
              </TableCell>
              <TableCell>
                <LeaderboardProgression row={row} />
              </TableCell>
              <TableCell>
                <LeaderboardRankTile row={row} />
              </TableCell>
              {laneIds.map((laneId) => {
                const { text, label } = laneFigure(row, laneId)
                return (
                  <TableCell
                    className="text-right"
                    data-lane={laneId}
                    data-testid="leaderboard-lane-cell"
                    key={laneId}
                  >
                    <span className="flex flex-col items-end gap-0.5">
                      <LaneObjectives
                        groups={groups}
                        laneId={laneId}
                        row={row}
                      />
                      <span
                        aria-label={label}
                        className="font-semibold tabular-nums"
                        data-lane={laneId}
                        data-testid="leaderboard-lane-points"
                      >
                        {text}
                      </span>
                    </span>
                  </TableCell>
                )
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function CrossLaneList({
  rows,
  groups,
  figure,
  nameOf,
  goals,
  onAddToTeam,
  laneIds,
}: {
  rows: readonly CrossLaneLeaderboardRow[]
  groups: readonly ObjectiveChipGroup[]
  figure: LeaderboardFigure
  nameOf: (unit: LegendaryEventUnit) => string
  goals: LeaderboardGoalsViewModel
  onAddToTeam?: (unitId: string, laneId: LegendaryEventLaneId) => void
  laneIds: readonly LegendaryEventLaneId[]
}) {
  const { t } = useTranslation("legendaryEvents")
  const laneFigure = useLaneFigure(figure)
  const { shown, showAll } = useCappedRows(
    rows,
    `${laneIds.join()}:${rows.length}`
  )
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <ul className="flex min-w-0 flex-col gap-2" data-testid="cross-lane-list">
        {shown.map((row) => (
          <li
            className="flex min-w-0 flex-col gap-2 rounded-xl border p-2.5"
            data-ownership={row.ownership}
            data-testid="leaderboard-row"
            data-unit={row.unit.id}
            key={row.unit.id}
          >
            <div className="flex min-w-0 items-center justify-between gap-2">
              <span className="-my-1.5 flex min-w-0 items-center gap-1">
                <LeaderboardUnit
                  goalLines={goals.badgeLines(row.unit.id)}
                  name={nameOf(row.unit)}
                  previewed={goals.previewed.has(row.unit.id)}
                  row={row}
                />
                <LeaderboardRowActions
                  name={nameOf(row.unit)}
                  onCreateGoal={() => goals.onCreateGoal(row.unit.id, null)}
                  addToTeam={crossLaneAddToTeam(row, laneIds, onAddToTeam)}
                  size="card"
                />
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <LeaderboardProgression row={row} />
                <LeaderboardRankTile row={row} />
              </span>
            </div>
            <div className="flex min-w-0 flex-col gap-1 text-sm">
              <span className="text-xs font-medium text-muted-foreground">
                {t(`leaderboard.${figure}Points`)}
              </span>
              {laneIds.map((laneId) => {
                const { text, label } = laneFigure(row, laneId)
                return (
                  <span
                    className="flex min-w-0 items-center justify-between gap-2"
                    data-lane={laneId}
                    data-testid="leaderboard-lane-cell"
                    key={laneId}
                  >
                    <span
                      aria-hidden="true"
                      className="w-12 shrink-0 text-xs text-muted-foreground"
                    >
                      {t(`lanes.${laneId}`)}
                    </span>
                    <LaneObjectives groups={groups} laneId={laneId} row={row} />
                    <span
                      aria-label={label}
                      className="ml-auto font-semibold tabular-nums"
                      data-lane={laneId}
                      data-testid="leaderboard-lane-points"
                    >
                      {text}
                    </span>
                  </span>
                )
              })}
            </div>
          </li>
        ))}
      </ul>
      {showAll}
    </div>
  )
}
