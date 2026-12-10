import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import { ChevronRight } from "lucide-react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import { useObjectiveLabel } from "@/entities/legendary-event"
import {
  DetailsOverlay,
  DetailsSheet,
  HintTrigger,
  ObjectiveIcon,
} from "@/shared/ui"
import type {
  LegendaryEventLane,
  PotentialCellState,
} from "@/entities/legendary-event"
import { numberFormat } from "@/shared/lib"

import type { LanePotentialViewModel } from "../../model/legendary-event/lane-potential.view-model"
import { useProgressColumns } from "../../model/legendary-event/progress/progress-columns"

const STATES: readonly PotentialCellState[] = [
  "cleared",
  "teams",
  "roster",
  "goals",
  "out",
]

/** Filled, outlined, hatched, dashed, empty (design D3): the states never rely on colour alone. */
const CELL_CLASS: Record<PotentialCellState, string> = {
  cleared: "bg-(--event-legendary)",
  // Another hue as well as an outline, so it doesn't read as Cleared (LE audit 4, W6).
  teams: "border-2 border-(--chart-2) bg-(--chart-2)/15",
  roster:
    "border border-(--event-legendary)/60 bg-[repeating-linear-gradient(135deg,var(--event-legendary)_0_1.5px,transparent_1.5px_4px)]",
  goals: "border border-dashed border-(--chart-3) bg-(--chart-3)/30",
  out: "border border-border bg-muted/40",
}

/**
 * A lane's roster potential map (spec: potential mini map): one column per battle, defeat-all
 * then the five objectives as rows, with the summary lines above and the legend below. A column's
 * label (battle, points, each row's state) shows as a tooltip on desktop; on a phone the whole map
 * is one tap target whose bottom sheet lists every battle in a table.
 */
export function RosterPotentialMap({
  lane,
  view,
  isMobile,
}: {
  lane: LegendaryEventLane
  view: LanePotentialViewModel
  isMobile: boolean
}) {
  const { t } = useTranslation("legendaryEvents")
  const columns = useProgressColumns(lane)
  if (view.kind === "loading") {
    return (
      <div data-testid="roster-potential-loading">
        <span className="sr-only">{t("hub.loading")}</span>
        <Skeleton className="h-28 w-full rounded-lg" />
      </div>
    )
  }
  return (
    <div
      className="@container/map flex min-w-0 flex-col gap-2"
      data-testid="roster-potential"
    >
      <PotentialSummary lane={lane} view={view} />
      <div className="flex min-w-0 gap-1">
        {/* The rows' objectives, named in one hint that works on touch and keyboard too (LE
            audit 4, W6; ui-style-guide rule 8); the columns' labels already say every row. */}
        <HintTrigger
          className="shrink-0 self-start"
          data-testid="roster-potential-rows"
          hint={
            <ul className="flex flex-col gap-1">
              {columns.map((column, row) => (
                <li
                  className="flex items-center gap-2"
                  data-label={column.label}
                  key={row}
                >
                  <ObjectiveIcon icon={column.icon} />
                  {column.label}
                </li>
              ))}
            </ul>
          }
          label={t("laneOverview.potential.rowsLabel", {
            objectives: columns.map((column) => column.label).join(", "),
          })}
        >
          <span aria-hidden className="flex flex-col gap-px">
            {columns.map((column, row) => (
              <span
                className="flex h-3.5 items-center"
                data-label={column.label}
                key={row}
              >
                <ObjectiveIcon className="size-icon-sm" icon={column.icon} />
              </span>
            ))}
          </span>
        </HintTrigger>
        {isMobile ? (
          // Columns are 17px wide on a phone, too narrow to tap one by one (LE audit 2, X5): the
          // whole map is one button that opens every battle in a content-height bottom sheet
          // (ui-style-guide rule 8: a phone's details go in a sheet, not a scrolling popover).
          <DetailsSheet
            testId="roster-potential-battles-sheet"
            title={t("laneOverview.potential.title")}
            trigger={
              <Pressable
                aria-label={t("laneOverview.potential.showBattles")}
                className="flex min-w-0 flex-1 rounded-sm"
              >
                <ol
                  aria-hidden
                  className="flex min-w-0 flex-1 gap-px"
                  data-testid="roster-potential-map"
                >
                  {view.cells.map((cells, battle) => (
                    <li className="min-w-0 flex-1" key={battle}>
                      <PotentialColumn battle={battle} cells={cells} isMobile />
                    </li>
                  ))}
                </ol>
              </Pressable>
            }
          >
            <PotentialBattlesTable
              cells={view.cells}
              columns={columns}
              lane={lane}
            />
          </DetailsSheet>
        ) : (
          <PotentialMapColumns cells={view.cells} lane={lane} />
        )}
      </div>
      <PotentialLegend cells={view.cells} />
    </div>
  )
}

/**
 * The Teams tab's roster potential (feedback Dec 9): the summary's first line as a button that
 * opens the potential in a popover (desktop: the map with a label per battle) or a bottom sheet
 * (phone: every battle in a table), with the other summary lines and the legend in it.
 */
export function RosterPotentialLine({
  lane,
  view,
  isMobile,
}: {
  lane: LegendaryEventLane
  view: LanePotentialViewModel
  isMobile: boolean
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const columns = useProgressColumns(lane)
  const number = numberFormat(i18n.language)
  if (view.kind === "loading") {
    return (
      <div data-testid="roster-potential-loading">
        <span className="sr-only">{t("hub.loading")}</span>
        <Skeleton className="h-5 w-3/4 rounded-sm" />
      </div>
    )
  }
  if (view.kind === "unavailable") {
    return (
      <p
        className="text-sm text-muted-foreground"
        data-testid="roster-potential-summary"
      >
        {t("laneOverview.potential.needsEstimates")}
      </p>
    )
  }
  return (
    <DetailsOverlay
      focusContentOnOpen
      // Wide enough to read the map on desktop (feedback Dec 10: it looked very small).
      size="chart"
      testId="roster-potential-details"
      title={t("laneOverview.potential.title")}
      trigger={
        // A text link with a chevron (feedback Dec 9), underlined like the lane's battles link.
        <Button
          className="h-auto min-h-11 max-w-full justify-start p-0 text-left text-sm font-normal whitespace-normal underline underline-offset-4"
          data-testid="roster-potential-open"
          type="button"
          variant="link"
        >
          {potentialLink(t, view.potential)}
          <ChevronRight aria-hidden className="size-icon shrink-0" />
        </Button>
      }
    >
      <div className="flex min-w-0 flex-col gap-3">
        {/* The points left and the legend first, then the lines and the map (feedback Dec 9). */}
        <p
          className="text-sm font-medium"
          data-testid="roster-potential-points"
        >
          {potentialPointsLeft(t, view.potential, number)}
        </p>
        <PotentialLegend cells={view.cells} />
        <PotentialDetailLines lane={lane} view={view} />
        {isMobile ? (
          <PotentialBattlesTable
            cells={view.cells}
            columns={columns}
            lane={lane}
          />
        ) : (
          <div className="@container/map flex min-w-0 gap-1">
            <span aria-hidden className="flex shrink-0 flex-col gap-0.5">
              {columns.map((column, row) => (
                <span
                  className="flex h-5 items-center"
                  data-label={column.label}
                  key={row}
                >
                  <ObjectiveIcon className="size-icon" icon={column.icon} />
                </span>
              ))}
            </span>
            <PotentialMapColumns cells={view.cells} lane={lane} large />
          </div>
        )}
      </div>
    </DetailsOverlay>
  )
}

/** The map's battles as columns, each with its label (battle, points, each row's state) as a
 *  tooltip. */
function PotentialMapColumns({
  lane,
  cells: battles,
  large = false,
}: {
  lane: LegendaryEventLane
  cells: readonly (readonly PotentialCellState[])[]
  /** Taller cells, for the map in its own popover. */
  large?: boolean
}) {
  const { t } = useTranslation("legendaryEvents")
  const columns = useProgressColumns(lane)
  const labelOf = (cells: readonly PotentialCellState[], battle: number) =>
    [
      t("laneOverview.potential.column", {
        battle: battle + 1,
        points: lane.battlesPoints[battle] ?? 0,
      }),
      ...cells.map((state, row) =>
        t("laneOverview.potential.cellLabel", {
          row: columns[row]?.label ?? "",
          state: t(`laneOverview.potential.states.${state}`),
        })
      ),
    ].join(" · ")
  const view = { cells: battles }
  return (
    <ol
      aria-label={t("laneOverview.potential.title")}
      className={cn("flex min-w-0 flex-1", large ? "gap-0.5" : "gap-px")}
      data-testid="roster-potential-map"
    >
      {view.cells.map((cells, battle) => {
        const label = labelOf(cells, battle)
        return (
          <li className="min-w-0 flex-1" key={battle}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Pressable
                  aria-label={label}
                  className="flex w-full min-w-0 rounded-sm"
                  data-testid="roster-potential-column"
                >
                  <PotentialColumn
                    battle={battle}
                    cells={cells}
                    isMobile={false}
                    large={large}
                  />
                </Pressable>
              </TooltipTrigger>
              <TooltipContent>{label}</TooltipContent>
            </Tooltip>
          </li>
        )
      })}
    </ol>
  )
}

/** The cell states as swatches; "With planned goals" only where a cell shows it. */
function PotentialLegend({
  cells,
}: {
  cells: readonly (readonly PotentialCellState[])[]
}) {
  const { t } = useTranslation("legendaryEvents")
  const view = { cells }
  return (
    <ul
      className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground"
      data-testid="roster-potential-legend"
    >
      {STATES.filter(
        // Only the plan wizard's map has planned goals to show.
        (state) =>
          state !== "goals" || view.cells.some((cells) => cells.includes(state))
      ).map((state) => (
        <li className="flex items-center gap-1" key={state}>
          <span
            aria-hidden
            className={cn("size-3 rounded-xs", CELL_CLASS[state])}
          />
          {t(`laneOverview.potential.states.${state}`)}
        </li>
      ))}
    </ul>
  )
}

/** Every battle as a table row: its number, points and one state swatch per objective row, with
 *  the state as text for screen readers. */
function PotentialBattlesTable({
  lane,
  cells,
  columns,
}: {
  lane: LegendaryEventLane
  cells: readonly (readonly PotentialCellState[])[]
  columns: ReturnType<typeof useProgressColumns>
}) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <Table data-testid="roster-potential-battles">
      <TableHeader>
        <TableRow>
          <TableHead>{t("progress.battle")}</TableHead>
          <TableHead className="text-right">{t("progress.points")}</TableHead>
          {columns.map((column, row) => (
            <TableHead className="px-1 text-center" key={row}>
              <ObjectiveIcon className="mx-auto" icon={column.icon} />
              <span className="sr-only">{column.label}</span>
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {cells.map((states, battle) => (
          <TableRow data-battle={battle + 1} key={battle}>
            <TableCell className="tabular-nums">{battle + 1}</TableCell>
            <TableCell className="text-right tabular-nums">
              {lane.battlesPoints[battle] ?? 0}
            </TableCell>
            {states.map((state, row) => (
              <TableCell className="px-1" key={row}>
                <span
                  aria-hidden
                  className={cn(
                    "mx-auto block size-4 rounded-xs",
                    CELL_CLASS[state]
                  )}
                  data-state={state}
                />
                <span className="sr-only">
                  {t("laneOverview.potential.cellLabel", {
                    row: columns[row]?.label ?? "",
                    state: t(`laneOverview.potential.states.${state}`),
                  })}
                </span>
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

/** One battle's column: a cell per row, then its number (every third while narrow). */
function PotentialColumn({
  cells,
  battle,
  isMobile,
  large = false,
}: {
  cells: readonly PotentialCellState[]
  battle: number
  isMobile: boolean
  large?: boolean
}) {
  return (
    <span
      className={cn(
        "flex w-full min-w-0 flex-col",
        large ? "gap-0.5" : "gap-px"
      )}
    >
      {cells.map((state, row) => (
        <span
          className={cn(
            "w-full rounded-xs",
            large ? "h-5" : "h-3.5",
            CELL_CLASS[state]
          )}
          data-state={state}
          data-testid="roster-potential-cell"
          key={row}
        />
      ))}
      {/* Every third battle's number while the columns are narrow, so two-digit numbers don't
          run together (LE audit 4, W6); all of them once the map is wide. */}
      <span
        aria-hidden
        className={cn(
          "text-center text-muted-foreground tabular-nums",
          large ? "pt-0.5 text-xs" : "text-xs/3",
          battle % 3 === 0
            ? null
            : isMobile
              ? "invisible"
              : large
                ? "invisible @sm/map:visible"
                : "invisible @2xl/map:visible"
        )}
        data-labelled={battle % 3 === 0}
      >
        {battle + 1}
      </span>
    </span>
  )
}

/** The Teams board's potential link: "Roster potential: up to battle N". */
function potentialLink(
  t: TFunction<"legendaryEvents">,
  potential: Extract<LanePotentialViewModel, { kind: "ready" }>["potential"]
): string {
  return potential.defeatAllDepth === 0
    ? t("laneOverview.potential.linkCantWin")
    : t("laneOverview.potential.link", { battle: potential.defeatAllDepth })
}

/** The potential details' first line: the points the roster can still earn of the lane's. */
function potentialPointsLeft(
  t: TFunction<"legendaryEvents">,
  potential: Extract<LanePotentialViewModel, { kind: "ready" }>["potential"],
  number: Intl.NumberFormat
): string {
  return t("laneOverview.potential.pointsLeft", {
    points: number.format(potential.pointsLeft),
    total: number.format(potential.lanePointsLeft),
  })
}

/** The summary's first line: the battle the roster reaches and the points left. */
function potentialHeadline(
  t: TFunction<"legendaryEvents">,
  potential: Extract<LanePotentialViewModel, { kind: "ready" }>["potential"],
  number: Intl.NumberFormat
): string {
  return potential.defeatAllDepth === 0
    ? t("laneOverview.potential.cantWin")
    : t("laneOverview.potential.reaches", {
        battle: potential.defeatAllDepth,
        points: number.format(potential.pointsLeft),
        total: number.format(potential.lanePointsLeft),
      })
}

function PotentialSummary({
  lane,
  view,
}: {
  lane: LegendaryEventLane
  view: Exclude<LanePotentialViewModel, { kind: "loading" }>
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  if (view.kind === "unavailable") {
    return (
      <p
        className="text-sm text-muted-foreground"
        data-testid="roster-potential-summary"
      >
        {t("laneOverview.potential.needsEstimates")}
      </p>
    )
  }
  return (
    <div
      className="flex flex-col text-sm"
      data-testid="roster-potential-summary"
    >
      <p className="font-medium">
        {potentialHeadline(t, view.potential, number)}
      </p>
      <PotentialDetailLines lane={lane} view={view} />
    </div>
  )
}

/** The summary's other lines: where the roster falls behind, objectives no unit meets, and what
 *  the planned goals add. */
function PotentialDetailLines({
  lane,
  view,
}: {
  lane: LegendaryEventLane
  view: Extract<LanePotentialViewModel, { kind: "ready" }>
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const objectiveLabel = useObjectiveLabel()
  const number = numberFormat(i18n.language)
  const { potential } = view
  const uncovered = lane.unitsRestrictions
    .filter((objective) =>
      potential.uncoveredObjectiveIndexes.includes(objective.index)
    )
    .toSorted((a, b) => a.index - b.index)
    .map((objective) => objectiveLabel(objective).label)
  const uncoveredText =
    uncovered.length > 0
      ? t("laneOverview.potential.noUnitFor", {
          objectives: uncovered.join(", "),
        })
      : ""
  return (
    <div
      className="flex flex-col text-sm"
      data-testid="roster-potential-details-lines"
    >
      <p className="text-muted-foreground">
        {potential.fallsBehindBattle === null
          ? t("laneOverview.potential.reachesAll") + uncoveredText
          : t("laneOverview.potential.fallsBehind", {
              battle: potential.fallsBehindBattle,
            }) + uncoveredText}
      </p>
      {view.upgraded && view.upgraded.pointsLeft > potential.pointsLeft ? (
        <p data-testid="roster-potential-goals">
          {t("laneOverview.potential.withGoals", {
            battle: view.upgraded.defeatAllDepth,
            points: number.format(
              view.upgraded.pointsLeft - potential.pointsLeft
            ),
          })}
        </p>
      ) : null}
    </div>
  )
}
