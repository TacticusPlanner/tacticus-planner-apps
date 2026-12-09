import { useCallback, useId, useMemo, useState } from "react"
import type { FocusEvent, KeyboardEvent, ReactNode } from "react"
import { useTranslation } from "react-i18next"
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  ChevronsUp,
  Plus,
  X,
} from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { IconButton } from "@workspace/ui/components/icon-button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { Pressable } from "@workspace/ui/components/pressable"

import {
  LEGENDARY_EVENT_LANE_IDS,
  useLaneAllowedRule,
  useObjectiveLabel,
  EventUnitChip,
  RankShadingLegend,
  useUnitTileSettings,
} from "@/entities/legendary-event"
import { AllowedFactionsChip, ErrorAlert, ObjectiveIcon } from "@/shared/ui"
import type {
  LegendaryEvent,
  LegendaryEventLaneId,
  LegendaryEventRosterUnit,
  LegendaryEventUnit,
} from "@/entities/legendary-event"
import { laneTeams } from "@/features/legendary-event-plan"
import { useUnitName } from "@/shared/unit-name"
import {
  numberFormat,
  storedPreference,
  useStoredPreference,
} from "@/shared/lib"

import type {
  ProgressGridViewModel,
  ReadValue,
} from "../../../model/legendary-event/legendary-event-page.view-model"
import { rosterMap } from "../../../model/legendary-event/teams/teams.view-model"
import type {
  TeamPowerSource,
  TeamsSectionState,
} from "../../../model/legendary-event/teams/teams.view-model"

import {
  buildEventBoardLane,
  buildEventBoardTable,
  laneAllowedFactions,
} from "../../../model/legendary-event/overview/event-board.view-model"
import {
  expandLane,
  hiddenUnitCount,
  parseCollapsedLanes,
  toggleCollapsedLane,
} from "../../../model/legendary-event/overview/event-board-collapse"
import type {
  EventBoardLane,
  EventBoardObjective,
  EventBoardTableColumn,
} from "../../../model/legendary-event/overview/event-board.view-model"
import { EstimatesDisclaimer } from "../estimates-disclaimer"
import { useScrollEdges } from "./use-scroll-edges"

/** The best-five line: V1 drew a dashed rule under the fifth unit of every column. */
const TEAM_LINE = 5

/** How many units each column lists before "Show all": the best five and two spares below the
 *  team line. */
const SHOWN = 7

/** A unit-table column's minimum width: the stacked unit chip (~94px). Three lanes of five then fit
 *  side by side from about 1920px with the sidebar open; narrower screens scroll the table. */
const COLUMN_MIN_REM = 8

/** The lanes whose unit lists are collapsed, per browser. */
const COLLAPSED_LANES = storedPreference(
  "legendaryEvents",
  "eventBoardCollapsedLanes"
)

const LANE_GRID: Record<number, string> = {
  1: "",
  // By the board's own width, not the screen's: a lane needs its five 8rem objective columns
  // (about 41rem with its padding) before it shares a row, so no column is clipped (LE audit 2,
  // T1) and every tile keeps room for its name (feedback Dec 9).
  2: "@[84rem]/board:grid-cols-2",
  3: "@[84rem]/board:grid-cols-2 @[127rem]/board:grid-cols-3",
}

/** In the two-column layout of three lanes, the last lane spans both columns rather than sitting
 *  beside a lane-high gap (LE audit 3, T7). */
const LAST_OF_THREE = "@[84rem]/board:col-span-2 @[127rem]/board:col-span-1"

/** What the unit table lists: the catalog units and the synced roster (undefined when signed out
 *  or unavailable: ownership is then unknown). Independent of the plan. */
interface EventBoardCatalog {
  units: ReadValue<readonly LegendaryEventUnit[]>
  roster: readonly LegendaryEventRosterUnit[] | undefined
}

/** Opens the team editor on a new team for the lane covering the selected objectives. */
type AddBoardTeam = (
  laneId: LegendaryEventLaneId,
  objectiveIndexes: readonly number[]
) => void

/**
 * The Teams tab's Event board, as V1's Teams tab: the shown lanes (the page's lane selection) side
 * by side from 1024px (stacked below), each with its rule and overview figures, a unit table (one
 * column per objective listing the allowed units that satisfy it, strongest owned first, coloured
 * by rank, with a dashed line under the best five) and the lane's Teams section with its team
 * cards. Picking objective headings, or a unit in a column, merges them into one column of the
 * units satisfying all of them; Create team starts a team on the selection. Each lane's unit list collapses to its objective headings, one lane
 * at a time or all at once from the board's header, remembered per browser.
 */
export function EventBoard({
  event,
  laneIds,
  teams,
  progressGrid,
  unitPower,
  catalog,
  laneFigures,
  laneBattles,
  laneSuggestedObjectives,
  laneTeamsSection,
  onAddTeam,
  onOpenLeaderboards,
}: {
  event: LegendaryEvent
  /** The shown lanes, in lane order (the page's lane selection). */
  laneIds: readonly LegendaryEventLaneId[]
  teams: TeamsSectionState
  progressGrid: ProgressGridViewModel
  unitPower: TeamPowerSource
  catalog: EventBoardCatalog
  /** The lane's overview figures, under its name. */
  laneFigures: (laneId: LegendaryEventLaneId) => ReactNode
  /** The lane's battle count, on its name row (feedback Dec 9). */
  laneBattles?: (laneId: LegendaryEventLaneId) => ReactNode
  /** The objectives a Suggest teams proposal covers: "No team" only marks those (feedback Dec 9).
   *  Without it no heading is marked. */
  laneSuggestedObjectives?: (
    laneId: LegendaryEventLaneId
  ) => ReadonlySet<number>
  /** The lane's Teams section (its team cards, Add team and Suggest teams), under its table. */
  laneTeamsSection: (laneId: LegendaryEventLaneId) => ReactNode
  onAddTeam: AddBoardTeam
  /** Opens the Leaderboards tab: a button beside the heading. */
  onOpenLeaderboards?: () => void
}) {
  const { t } = useTranslation("legendaryEvents")
  const rankShading = useUnitTileSettings().view.rankShading
  const [selection, setSelection] = useState<
    Partial<Record<LegendaryEventLaneId, readonly number[]>>
  >({})
  const [collapsed, setCollapsed] = useStoredPreference(
    COLLAPSED_LANES,
    parseCollapsedLanes
  )
  const toggleObjective = useCallback(
    (laneId: LegendaryEventLaneId, index: number) => {
      // Picking an objective shows the units that fit it, so a collapsed lane opens.
      const expanded = expandLane(collapsed, laneId)
      if (expanded !== collapsed) setCollapsed(expanded)
      setSelection((current) => {
        const selected = current[laneId] ?? []
        return {
          ...current,
          [laneId]: selected.includes(index)
            ? selected.filter((entry) => entry !== index)
            : [...selected, index],
        }
      })
    },
    [collapsed, setCollapsed]
  )
  const clearObjectives = useCallback(
    (laneId: LegendaryEventLaneId) =>
      setSelection((current) => ({ ...current, [laneId]: [] })),
    []
  )
  const lanes = useMemo(
    () =>
      Object.fromEntries(
        LEGENDARY_EVENT_LANE_IDS.map((laneId) => [
          laneId,
          buildEventBoardLane(
            event[laneId],
            teams.kind === "ready" ? laneTeams(teams.plan, laneId) : [],
            teams.kind === "ready" ? teams.units : [],
            progressGrid.kind === "ready"
              ? progressGrid.lanes[laneId]
              : undefined
          ),
        ])
      ) as Record<LegendaryEventLaneId, EventBoardLane>,
    [event, teams, progressGrid]
  )
  return (
    <section
      aria-labelledby="legendary-event-board-title"
      className="@container/board flex min-w-0 flex-col gap-3"
      data-testid="legendary-event-board"
    >
      {/* Each lane sizes its own unit list (buttons at its end), so the board has no second,
          page-wide collapse button (LE audit 2, T4). */}
      <div className="flex min-w-0 items-center gap-1">
        <h2 className="text-lg font-semibold" id="legendary-event-board-title">
          {t("eventBoard.title")}
        </h2>
        {/* One info button for how to read the board: the rank colours, the dashed line and
            the estimates note (LE audit 3, O1 / T3). */}
        <EstimatesDisclaimer label={t("eventBoard.howToRead")}>
          {rankShading ? (
            <>
              <p>{t("rankShading.description")}</p>
              <RankShadingLegend />
            </>
          ) : null}
          <p>{t("eventBoard.teamLine", { count: TEAM_LINE })}</p>
        </EstimatesDisclaimer>
        {onOpenLeaderboards ? (
          // The leaderboards have their own tab; this is the way there from the teams (feedback
          // Dec 9).
          <Button
            className="ml-auto"
            data-testid="event-board-open-leaderboards"
            onClick={onOpenLeaderboards}
            type="button"
            variant="outline"
          >
            {t("eventBoard.leaderboards")}
            <ArrowRight aria-hidden="true" />
          </Button>
        ) : null}
      </div>
      <div
        className={cn(
          "grid min-w-0 grid-cols-1 gap-3",
          LANE_GRID[laneIds.length]
        )}
      >
        {laneIds.map((laneId, index) => (
          <EventBoardColumn
            board={lanes[laneId]}
            catalog={catalog}
            className={
              laneIds.length === 3 && index === 2 ? LAST_OF_THREE : undefined
            }
            collapsed={collapsed.includes(laneId)}
            event={event}
            battles={laneBattles?.(laneId)}
            figures={laneFigures(laneId)}
            key={laneId}
            laneId={laneId}
            onAddTeam={onAddTeam}
            onClearObjectives={clearObjectives}
            onToggleCollapsed={() =>
              setCollapsed(toggleCollapsedLane(collapsed, laneId))
            }
            onToggleObjective={toggleObjective}
            selected={selection[laneId] ?? []}
            suggestedObjectives={laneSuggestedObjectives?.(laneId)}
            teamsSection={laneTeamsSection(laneId)}
            teamsState={teams}
            unitPower={unitPower}
          />
        ))}
      </div>
    </section>
  )
}

/**
 * One shown lane on the Event board: its name and allowed-units rule, its figures, its unit table
 * (the board's columns for the lane, or the selected objectives merged into one) and its Teams
 * section.
 */
function EventBoardColumn({
  event,
  laneId,
  board,
  teamsState,
  unitPower,
  catalog,
  selected,
  suggestedObjectives,
  collapsed,
  battles,
  figures,
  teamsSection,
  onToggleObjective,
  onClearObjectives,
  onToggleCollapsed,
  onAddTeam,
  className,
}: {
  event: LegendaryEvent
  laneId: LegendaryEventLaneId
  board: EventBoardLane
  teamsState: TeamsSectionState
  unitPower: TeamPowerSource
  catalog: EventBoardCatalog
  selected: readonly number[]
  suggestedObjectives: ReadonlySet<number> | undefined
  /** Whether the lane's unit list is collapsed to its objective headings. */
  collapsed: boolean
  battles?: ReactNode
  figures: ReactNode
  teamsSection: ReactNode
  onToggleObjective: (laneId: LegendaryEventLaneId, index: number) => void
  onClearObjectives: (laneId: LegendaryEventLaneId) => void
  onToggleCollapsed: () => void
  onAddTeam: AddBoardTeam
  className?: string
}) {
  const { t } = useTranslation("legendaryEvents")
  const allowedRule = useLaneAllowedRule()
  const unitName = useUnitName()
  const lane = event[laneId]
  const laneName = t(`lanes.${laneId}`)
  const rule = allowedRule(lane)
  const teamsReady = teamsState.kind === "ready"
  const rosterById = useMemo(
    () => (catalog.roster ? rosterMap(catalog.roster) : undefined),
    [catalog.roster]
  )
  const { units } = catalog
  const powerContext = typeof unitPower === "object" ? unitPower : null
  const columns = useMemo(
    () =>
      Array.isArray(units)
        ? buildEventBoardTable(
            lane,
            units as readonly LegendaryEventUnit[],
            rosterById,
            powerContext,
            new Set(selected),
            (unitId) => unitName("Character", unitId)
          )
        : undefined,
    [lane, units, rosterById, powerContext, selected, unitName]
  )
  const objectivesByIndex = useMemo(
    () =>
      new Map(board.objectives.map((entry) => [entry.objective.index, entry])),
    [board.objectives]
  )
  const allowedFactions = useMemo(
    () =>
      Array.isArray(units)
        ? laneAllowedFactions(lane, units as readonly LegendaryEventUnit[])
        : undefined,
    [lane, units]
  )
  return (
    <Card
      className={cn("min-w-0 gap-3 py-3", className)}
      data-collapsed={collapsed ? "true" : undefined}
      data-lane={laneId}
      data-testid="event-board-lane"
    >
      <CardHeader className="flex min-w-0 flex-col items-stretch gap-2 px-2">
        <div className="flex w-full min-w-0 flex-row items-center justify-between gap-2">
          {/* A lane that bars units names the factions it allows with the shared chip, its rule
              ("No Chaos") under them in the hint (feedback Dec 9). */}
          <CardTitle className="flex min-w-0 items-center gap-2">
            <h3 className="truncate" data-testid="legendary-event-lane-label">
              {laneName}
            </h3>
            {rule && allowedFactions && allowedFactions.size > 0 ? (
              <AllowedFactionsChip
                data-testid="event-board-lane-allowed"
                factions={allowedFactions}
                note={rule}
              />
            ) : rule ? (
              <span className="truncate text-sm font-normal text-muted-foreground">
                {rule}
              </span>
            ) : null}
          </CardTitle>
          {battles}
        </div>
        {figures}
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-3 px-2">
        <UnitTable
          collapsed={collapsed}
          columns={columns}
          laneId={laneId}
          objectivesByIndex={objectivesByIndex}
          onAddTeam={onAddTeam}
          onClearObjectives={onClearObjectives}
          onToggleCollapsed={onToggleCollapsed}
          onToggleObjective={onToggleObjective}
          selected={selected}
          showCoverage={teamsReady}
          suggestedObjectives={suggestedObjectives}
          unitsState={
            units === "loading" || units === "error" ? units : "ready"
          }
        />
        {teamsState.kind === "hidden" ? null : (
          <div className="min-w-0 border-t pt-3">{teamsSection}</div>
        )}
      </CardContent>
    </Card>
  )
}

/**
 * A lane's unit table: one column per objective (or the merged selection), each listing the units
 * that satisfy it, best first. Above it, Create team starts a team on the picked objectives; at
 * its end, buttons size the list: Show all / Show best seven and Collapse / Expand. Under each column a "+N" row counts the units left hidden and shows more. Pressing
 * a unit picks its column's objective, as its heading does (feedback Dec 9); the table is one Tab
 * stop with arrow-key movement (`useBoardGridFocus`).
 */
function UnitTable({
  laneId,
  columns,
  objectivesByIndex,
  selected,
  showCoverage,
  suggestedObjectives,
  unitsState,
  collapsed,
  onToggleObjective,
  onClearObjectives,
  onToggleCollapsed,
  onAddTeam,
}: {
  laneId: LegendaryEventLaneId
  collapsed: boolean
  onToggleCollapsed: () => void
  columns: EventBoardTableColumn[] | undefined
  objectivesByIndex: ReadonlyMap<number, EventBoardObjective>
  selected: readonly number[]
  showCoverage: boolean
  suggestedObjectives: ReadonlySet<number> | undefined
  unitsState: "loading" | "error" | "ready"
  onToggleObjective: (laneId: LegendaryEventLaneId, index: number) => void
  onClearObjectives: (laneId: LegendaryEventLaneId) => void
  onAddTeam: AddBoardTeam
}) {
  const { t } = useTranslation("legendaryEvents")
  const headingId = useId()
  // Each column lists its best seven (the team line and two more), so the lanes stay short and the
  // teams are in reach; Expand lists every unit. On a phone the table then grows with its
  // content rather than scrolling inside the scrolling page.
  const [showAll, setShowAll] = useState(false)
  const capped = !showAll
  const grid = useBoardGridFocus(
    (columns ?? []).map((column) =>
      capped ? Math.min(column.units.length, SHOWN) : column.units.length
    )
  )
  const keysHintId = useId()
  const {
    ref: scrollerRef,
    start: fadeStart,
    end: fadeEnd,
  } = useScrollEdges<HTMLDivElement>()
  const longest = Math.max(
    0,
    ...(columns ?? []).map((column) => column.units.length)
  )
  const headingFor = (indexes: readonly number[]) =>
    `${headingId}-${indexes.join("+")}`
  // Before the units load the headings still show every objective, one column each.
  const headings =
    columns?.map((column) => column.objectiveIndexes) ??
    [...objectivesByIndex.keys()].map((index) => [index])
  const template = {
    gridTemplateColumns: `repeat(${headings.length}, minmax(${COLUMN_MIN_REM}rem, 1fr))`,
  }
  // At least every column's minimum (plus the 1px gaps and padding), and otherwise the box's width.
  // Not `w-max`: that would widen each column to its heading's unwrapped label.
  const contentMinWidth = `calc(${headings.length} * ${COLUMN_MIN_REM}rem + ${headings.length + 1}px)`
  const hiddenCounts = (columns ?? []).map((column) =>
    hiddenUnitCount(column.units.length, collapsed, showAll, SHOWN)
  )
  const showMore = () => {
    if (collapsed) {
      onToggleCollapsed()
      setShowAll(false)
    } else setShowAll(true)
  }
  const pickColumn = (objectiveIndexes: readonly number[]) => {
    const [first] = objectiveIndexes
    if (objectiveIndexes.every((index) => selected.includes(index)))
      onClearObjectives(laneId)
    else if (first !== undefined) onToggleObjective(laneId, first)
  }
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {selected.length > 0 ? (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Button
            data-testid="event-board-create-team"
            onClick={() => onAddTeam(laneId, selected)}
            size="sm"
            type="button"
          >
            <Plus aria-hidden="true" />
            {t("eventBoard.createTeam", { count: selected.length })}
          </Button>
          <IconButton
            label={t("eventBoard.clearSelection")}
            onClick={() => onClearObjectives(laneId)}
            size="icon-sm"
          >
            <X aria-hidden="true" />
          </IconButton>
        </div>
      ) : null}
      {/* A narrow screen scrolls the columns sideways: it says so, each swipe stops at a column and
          the hidden side fades, so no objective is cut off unseen (LE audit 3 T1). */}
      {fadeStart || fadeEnd ? (
        <p className="text-xs text-muted-foreground">
          {t("eventBoard.swipeHint", { count: headings.length })}
        </p>
      ) : null}
      <div className="relative min-w-0">
        <div
          className="min-w-0 snap-x snap-proximity overflow-x-auto rounded-md border md:max-h-[max(34rem,calc(100dvh-18rem))] md:overflow-y-auto"
          data-testid="event-board-table"
          ref={scrollerRef}
        >
          {/* As wide as the columns, not the scroll box: the sticky heading row (and its background)
          then spans every column and moves sideways with them on a narrow screen. */}
          <div
            className="w-full"
            data-testid="event-board-table-content"
            style={{ minWidth: contentMinWidth }}
          >
            <div
              className="sticky top-0 z-10 grid gap-px border-b bg-card"
              role="group"
              aria-label={t("laneOverview.objectives")}
              style={template}
            >
              {headings.map((indexes) => (
                <ObjectiveHeading
                  id={headingFor(indexes)}
                  entries={indexes
                    .map((index) => objectivesByIndex.get(index))
                    .filter((entry) => entry !== undefined)}
                  key={indexes.join("+")}
                  onToggle={(index) => onToggleObjective(laneId, index)}
                  selected={selected}
                  showCoverage={showCoverage}
                  suggestedObjectives={suggestedObjectives}
                />
              ))}
            </div>
            {collapsed ? null : unitsState === "loading" ? (
              <Skeleton className="m-1 h-32 rounded-md" />
            ) : null}
            {!collapsed && unitsState === "error" ? (
              <div className="p-2">
                <ErrorAlert>{t("teams.loadError")}</ErrorAlert>
              </div>
            ) : null}
            {columns && !collapsed ? (
              // The arrow keys come from the unit buttons inside, delegated to the table.
              // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
              <div
                aria-describedby={keysHintId}
                className="grid gap-px p-px"
                onFocus={grid.onFocus}
                onKeyDown={grid.onKeyDown}
                role="group"
                style={template}
              >
                <span hidden id={keysHintId}>
                  {t("eventBoard.keysHint")}
                </span>
                {columns.map((column, columnIndex) => {
                  const picked = column.objectiveIndexes.every((index) =>
                    selected.includes(index)
                  )
                  return (
                    <ul
                      aria-describedby={headingFor(column.objectiveIndexes)}
                      aria-label={t("eventBoard.columnUnits", {
                        count: column.units.length,
                      })}
                      className="@container flex min-w-0 flex-col gap-px"
                      data-testid="event-board-column"
                      key={column.objectiveIndexes.join("+")}
                    >
                      {column.units.length === 0 ? (
                        <li className="p-1 text-center text-xs text-muted-foreground">
                          {t("eventBoard.noUnits")}
                        </li>
                      ) : null}
                      {(capped
                        ? column.units.slice(0, SHOWN)
                        : column.units
                      ).map((unit, position) => (
                        <li
                          className={cn(
                            position === TEAM_LINE &&
                              "mt-0.5 border-t-2 border-dashed border-foreground/60 pt-0.5"
                          )}
                          key={unit.unitId}
                        >
                          <EventUnitChip
                            action={{
                              onActivate: () =>
                                pickColumn(column.objectiveIndexes),
                              hint: picked
                                ? t("eventBoard.unpickObjectives")
                                : t("eventBoard.pickObjective"),
                              testId: "event-board-unit-button",
                              tabIndex: grid.tabIndex(columnIndex, position),
                            }}
                            fill
                            unit={unit}
                          />
                        </li>
                      ))}
                    </ul>
                  )
                })}
              </div>
            ) : null}
            {/* The 8th row: how many units each column leaves hidden; pressing it shows more. */}
            {columns && hiddenCounts.some((count) => count > 0) ? (
              <div
                className="grid gap-px border-t p-px"
                data-testid="event-board-hidden-row"
                style={template}
              >
                {hiddenCounts.map((count, columnIndex) =>
                  count > 0 ? (
                    <Pressable
                      aria-label={t("eventBoard.hiddenUnits", { count })}
                      className="min-h-8 rounded-sm text-center text-sm font-semibold text-muted-foreground tabular-nums hover:bg-muted hover:text-foreground"
                      data-testid="event-board-hidden-count"
                      key={columns[columnIndex]?.objectiveIndexes.join("+")}
                      onClick={showMore}
                    >
                      +{count}
                    </Pressable>
                  ) : (
                    <span
                      key={columns[columnIndex]?.objectiveIndexes.join("+")}
                    />
                  )
                )}
              </div>
            ) : null}
          </div>
        </div>
        {fadeStart ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-px left-px w-10 rounded-l-md bg-linear-to-r from-card to-transparent"
          />
        ) : null}
        {fadeEnd ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-px right-px w-10 rounded-r-md bg-linear-to-l from-card to-transparent"
          />
        ) : null}
      </div>
      {/* The list's size, as buttons at its end (feedback Dec 9): show all or back to the best
          seven, and collapse to the headings or expand again. */}
      <div
        className="flex min-w-0 flex-wrap justify-center gap-1"
        data-testid="event-board-units"
      >
        {collapsed ? (
          <Button
            data-testid="event-board-expand"
            onClick={() => {
              onToggleCollapsed()
              setShowAll(false)
            }}
            size="sm"
            type="button"
            variant="ghost"
          >
            <ChevronDown aria-hidden="true" />
            {t("eventBoard.expand")}
          </Button>
        ) : (
          <>
            {longest > SHOWN ? (
              <Button
                data-testid="event-board-show-all"
                onClick={() => setShowAll(!showAll)}
                size="sm"
                type="button"
                variant="ghost"
              >
                {showAll ? (
                  <ChevronUp aria-hidden="true" />
                ) : (
                  <ChevronDown aria-hidden="true" />
                )}
                {showAll
                  ? t("eventBoard.showBest", { count: SHOWN })
                  : t("eventBoard.showAll")}
              </Button>
            ) : null}
            <Button
              data-testid="event-board-collapse"
              onClick={onToggleCollapsed}
              size="sm"
              type="button"
              variant="ghost"
            >
              <ChevronsUp aria-hidden="true" />
              {t("eventBoard.collapse")}
            </Button>
          </>
        )}
      </div>
    </div>
  )
}

const CELL = 'button[data-testid="event-board-unit-button"]'

/**
 * The unit table's keyboard focus: the whole table is one Tab stop (the last focused unit, at first
 * the top of the first column), and the arrow keys move between units, Home and End to a column's
 * first and last. Without it a keyboard user tabs through every unit of every lane, hundreds on a
 * wide screen, before reaching the teams.
 */
function useBoardGridFocus(counts: readonly number[]) {
  const [active, setActive] = useState({ column: 0, row: 0 })
  // The remembered unit, kept inside the table as columns change or shrink (the best seven until "Show all").
  const stopColumn =
    (counts[active.column] ?? 0) > 0
      ? active.column
      : counts.findIndex((count) => count > 0)
  const stopRow =
    stopColumn === active.column
      ? Math.min(active.row, (counts[stopColumn] ?? 1) - 1)
      : 0
  /** The table's columns, in order. */
  const columnsOf = (grid: HTMLElement) => [
    ...grid.querySelectorAll<HTMLElement>(":scope > ul"),
  ]
  /** The column and row of a focused unit button in the table, or null for anything else. */
  const positionOf = (grid: HTMLElement, target: EventTarget) => {
    if (!(target instanceof HTMLButtonElement) || !target.matches(CELL))
      return null
    const list = target.closest("ul")
    if (!list) return null
    const column = columnsOf(grid).indexOf(list)
    const row = [...list.querySelectorAll(CELL)].indexOf(target)
    return column < 0 || row < 0 ? null : { column, row }
  }
  /** The next column with units in a direction, or `from` when there is none. */
  const nextColumn = (from: number, step: 1 | -1) => {
    for (
      let column = from + step;
      column >= 0 && column < counts.length;
      column += step
    ) {
      if ((counts[column] ?? 0) > 0) return column
    }
    return from
  }
  return {
    tabIndex: (column: number, row: number) =>
      column === stopColumn && row === stopRow ? 0 : -1,
    onFocus: (event: FocusEvent<HTMLDivElement>) => {
      const at = positionOf(event.currentTarget, event.target)
      if (at && (at.column !== active.column || at.row !== active.row))
        setActive(at)
    },
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
      const at = positionOf(event.currentTarget, event.target)
      if (!at) return
      const last = (column: number) => (counts[column] ?? 1) - 1
      let next: { column: number; row: number }
      switch (event.key) {
        case "ArrowDown":
          next = { ...at, row: Math.min(at.row + 1, last(at.column)) }
          break
        case "ArrowUp":
          next = { ...at, row: Math.max(at.row - 1, 0) }
          break
        case "ArrowRight":
        case "ArrowLeft": {
          const column = nextColumn(
            at.column,
            event.key === "ArrowRight" ? 1 : -1
          )
          next = { column, row: Math.min(at.row, last(column)) }
          break
        }
        case "Home":
          next = { ...at, row: 0 }
          break
        case "End":
          next = { ...at, row: last(at.column) }
          break
        default:
          return
      }
      event.preventDefault()
      setActive(next)
      const cells = columnsOf(event.currentTarget)[
        next.column
      ]?.querySelectorAll<HTMLButtonElement>(CELL)
      cells?.[next.row]?.focus()
    },
  }
}

/** One table heading, in two short lines (feedback Dec 9, option A): the objective's icon and
 *  points, then its synced cleared count and name. "No team" (a dashed edge and a red dot) marks
 *  an objective no saved team covers while a Suggest teams proposal would; pressing it selects
 *  it. */
function ObjectiveHeading({
  id,
  entries,
  selected,
  showCoverage,
  suggestedObjectives,
  onToggle,
}: {
  id: string
  entries: EventBoardObjective[]
  selected: readonly number[]
  showCoverage: boolean
  suggestedObjectives: ReadonlySet<number> | undefined
  onToggle: (index: number) => void
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const objectiveLabel = useObjectiveLabel()
  const number = numberFormat(i18n.language)
  const merged = entries.length > 1
  return (
    <div
      id={id}
      className={cn(
        "flex min-w-0 snap-start flex-col gap-px",
        merged && "rounded-md bg-primary/10"
      )}
    >
      {entries.map((entry) => {
        const { label, icon } = objectiveLabel(entry.objective)
        const uncovered =
          showCoverage &&
          entry.coveringTeams === 0 &&
          (suggestedObjectives?.has(entry.objective.index) ?? false)
        const isSelected = selected.includes(entry.objective.index)
        const cleared =
          entry.cleared === null
            ? undefined
            : t("eventBoard.cleared", {
                cleared: number.format(entry.cleared),
                total: number.format(entry.battles),
              })
        return (
          <Tooltip key={entry.objective.index}>
            <TooltipTrigger asChild disableTouchToggle>
              <Pressable
                // Picking several, so each item is a checkbox (ui-style-guide rule 3).
                role="checkbox"
                aria-checked={isSelected}
                className={cn(
                  "relative flex min-w-0 flex-col items-center gap-0.5 rounded-md border border-transparent p-1 text-center",
                  uncovered && "border-dashed border-muted-foreground/60",
                  isSelected && "bg-primary/15"
                )}
                data-testid="event-board-objective"
                data-uncovered={uncovered ? "true" : undefined}
                onClick={() => onToggle(entry.objective.index)}
              >
                {isSelected ? (
                  <Check
                    aria-hidden="true"
                    className="absolute top-0.5 right-0.5 size-icon-xs text-primary"
                  />
                ) : null}
                <span className="flex items-center gap-1">
                  <ObjectiveIcon icon={icon} />
                  <span className="text-sm font-semibold tabular-nums">
                    {number.format(entry.objective.points)}
                  </span>
                  {uncovered ? (
                    <span
                      aria-hidden="true"
                      className="size-1.5 shrink-0 rounded-full bg-destructive"
                      data-testid="event-board-no-team-dot"
                    />
                  ) : null}
                </span>
                <span className="w-full min-w-0 truncate text-xs/tight">
                  {entry.cleared === null ? null : (
                    <span
                      aria-hidden="true"
                      className="text-muted-foreground tabular-nums"
                    >
                      {number.format(entry.cleared)}/
                      {number.format(entry.battles)}{" "}
                    </span>
                  )}
                  {label}
                </span>
                {cleared ? <span className="sr-only">{cleared}</span> : null}
                {uncovered ? (
                  <span className="sr-only">{t("eventBoard.noTeam")}</span>
                ) : null}
              </Pressable>
            </TooltipTrigger>
            <TooltipContent>
              {[label, cleared, uncovered ? t("eventBoard.noTeam") : ""]
                .filter(Boolean)
                .join(" · ")}
            </TooltipContent>
          </Tooltip>
        )
      })}
    </div>
  )
}
