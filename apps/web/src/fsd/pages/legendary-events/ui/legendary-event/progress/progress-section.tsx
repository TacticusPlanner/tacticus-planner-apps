import { useId, useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Card, CardContent, CardHeader } from "@workspace/ui/components/card"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Switch } from "@workspace/ui/components/switch"
import { Button } from "@workspace/ui/components/button"
import { FlaskConical, Pencil } from "lucide-react"

import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/shared/ui"
import { cn } from "@workspace/ui/lib/utils"

import type {
  LaneProgressView,
  LegendaryEvent,
  LegendaryEventLaneId,
} from "@/entities/legendary-event"

import type { ProgressGridViewModel } from "../../../model/legendary-event/legendary-event-page.view-model"
import { ProgressGrid } from "./progress-grid"
import { useProgressColumns } from "../../../model/legendary-event/progress/progress-columns"
import { laneMarks } from "../../../model/legendary-event/progress/progress-marks"
import type { ProgressMarksViewModel } from "../../../model/legendary-event/progress/progress-marks"
import { LaneProgressHeader, MarksLegend } from "./progress-parts"
import { HowPointsDisclosure } from "../lane-overview"
import { ProgressRows } from "./progress-rows"
import { laneWhatIf } from "../../../model/legendary-event/what-if.view-model"
import type {
  LaneWhatIf,
  WhatIfViewModel,
} from "../../../model/legendary-event/what-if.view-model"
import { WhatIfPanel } from "./what-if-panel"
import { EstimatesDisclaimer } from "../estimates-disclaimer"

/**
 * On desktop the shown lanes sit side by side, as the Event board's columns do, once the section is
 * wide enough for every lane's table (~20rem with its Points column and "⋯" mark menu). It reads the
 * section's own width (container query), so at 1024px, with the sidebars open, the lanes go two up
 * instead of clipping Points and the mark menu into a sideways scroll (LE audit 4, R6).
 */
const LANE_GRID: Record<number, string> = {
  1: "",
  2: "@3xl:grid-cols-2",
  3: "@3xl:grid-cols-2 @min-[68rem]:grid-cols-3",
}

/**
 * The run tab's Synced progress section, one card per shown lane in lane order (side by side on
 * desktop): points earned of
 * the maximum, then the battles × objectives grid read from the last sync.
 * `layout` picks the desktop grid or the mobile compact rows. With editable `marks` (signed in, plan
 * loaded) not-cleared cells and incomplete rows carry Maybe clear / Stop here marks, and the marks
 * legend opens from an info button beside the heading. On the mobile rows the page's grid is
 * read-only: What if and Edit marks are buttons that open the grid full screen in that mode, with
 * Done to close it (feedback Dec 9), so scrolling past the grid can't open a mark menu.
 */
export function ProgressSection({
  event,
  laneSelector,
  laneIds,
  progressGrid,
  layout,
  marks,
  whatIf,
}: {
  event: LegendaryEvent
  /** The lane selection, under the heading: on phones it sticks only while this section shows. */
  laneSelector?: ReactNode
  laneIds: readonly LegendaryEventLaneId[]
  progressGrid: ProgressGridViewModel
  layout: "grid" | "rows"
  marks?: ProgressMarksViewModel
  /** The run tab's what-if mode, when the token plan and synced values are ready. */
  whatIf?: WhatIfViewModel
}) {
  const { t } = useTranslation("legendaryEvents")
  const whatIfSwitchId = useId()
  const [whatIfOn, setWhatIfOn] = useState(false)
  // Phones: the full-screen mode open over the read-only grid, if any.
  // The mode outlives the open state, so the sheet keeps its title and content while it slides out.
  const [mode, setMode] = useState<"whatIf" | "marks">("whatIf")
  const [open, setOpen] = useState(false)
  const openSheet = (next: "whatIf" | "marks") => {
    setMode(next)
    setOpen(true)
  }
  const phone = layout === "rows"
  const whatIfShown = whatIf !== undefined && whatIfOn && !phone
  const editable = marks?.editable === true && !whatIfShown
  const changeWhatIf = (on: boolean) => {
    setWhatIfOn(on)
    // Leaving what-if drops the ticks: nothing of it is kept.
    if (!on) whatIf?.onReset()
  }
  const closeDialog = () => {
    if (mode === "whatIf") whatIf?.onReset()
    setOpen(false)
  }
  // Leaving the phone layout (a tablet turning) unmounts the sheet: What if carries on with the
  // desktop switch on, so its ticks stay in view rather than hidden until it is next turned on.
  if (open && !phone) {
    setOpen(false)
    if (mode === "whatIf") setWhatIfOn(true)
  }
  return (
    <section
      aria-labelledby="legendary-event-progress-title"
      className="flex min-w-0 flex-col gap-3"
      data-testid="legendary-event-progress-grid"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1">
          <h2
            className="text-lg font-semibold"
            id="legendary-event-progress-title"
          >
            {t("progress.title")}
          </h2>
          {/* One info button for the estimates note and, on the editable grid, the marks key
              (audit E15; LE audit 3, R3). */}
          <EstimatesDisclaimer
            label={editable ? t("progress.infoLabel") : undefined}
          >
            {editable ? <MarksLegend /> : null}
          </EstimatesDisclaimer>
        </span>
        {/* Only once the grid has loaded: a tap before then would open the sheet later on its
            own. */}
        {phone && progressGrid.kind === "ready" ? (
          <div className="flex flex-wrap items-center gap-2">
            {whatIf ? (
              <Button
                onClick={() => openSheet("whatIf")}
                size="sm"
                type="button"
                variant="outline"
              >
                <FlaskConical aria-hidden="true" />
                {t("whatIf.toggle")}
              </Button>
            ) : null}
            {marks?.editable ? (
              <Button
                onClick={() => openSheet("marks")}
                size="sm"
                type="button"
                variant="outline"
              >
                <Pencil aria-hidden="true" />
                {t("progress.editMarks")}
              </Button>
            ) : null}
          </div>
        ) : whatIf && !phone ? (
          <label
            className="flex min-h-10 items-center gap-2 text-sm"
            htmlFor={whatIfSwitchId}
          >
            {t("whatIf.toggle")}
            <Switch
              checked={whatIfOn}
              data-testid="progress-what-if-toggle"
              id={whatIfSwitchId}
              onCheckedChange={changeWhatIf}
            />
          </label>
        ) : null}
      </div>
      {laneSelector}
      {/* The same "How points work" as the Teams tab (audit X2). */}
      <HowPointsDisclosure />
      {progressGrid.kind === "loading" ? (
        <div data-testid="progress-loading">
          <span className="sr-only">{t("hub.loading")}</span>
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      ) : progressGrid.kind === "unavailable" ? (
        <p
          className="text-sm text-muted-foreground"
          data-testid="progress-unavailable"
        >
          {t("progress.unavailable")}
        </p>
      ) : (
        <div className="@container min-w-0">
          <div
            className={cn(
              "grid min-w-0 grid-cols-1 gap-3 lg:items-start",
              layout === "grid" && LANE_GRID[laneIds.length]
            )}
            data-testid="progress-lanes"
          >
            {laneIds.map((laneId) => (
              <ProgressLane
                event={event}
                key={laneId}
                laneId={laneId}
                layout={layout}
                editing={editable && !phone}
                marks={editable ? marks : undefined}
                progress={progressGrid.lanes[laneId]}
                whatIf={whatIfShown ? laneWhatIf(whatIf, laneId) : undefined}
              />
            ))}
          </div>
        </div>
      )}
      {whatIfShown ? <WhatIfPanel whatIf={whatIf} /> : null}
      {/* Mounted while open whatever the grid's state, so a refetch shows a skeleton in the
          sheet rather than closing it (and keeping the ticks) or reopening it later. */}
      {phone ? (
        <ResponsiveDialog
          onOpenChange={(open) => {
            if (!open) closeDialog()
          }}
          open={open}
        >
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>
              {mode === "whatIf" ? t("whatIf.toggle") : t("progress.editMarks")}
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              {mode === "whatIf"
                ? t("whatIf.dialogHint")
                : t("progress.editMarksHint")}
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          {/* The rows' column header sticks to the dialog's top, not under the page's bars: -0.5rem
              lifts it over the body's top padding, so no row shows above it. */}
          <ResponsiveDialogBody className="gap-3 [--le-lanes-h:0px] [--le-tabs-h:0px] [--mobile-sticky-top:-0.5rem]">
            {progressGrid.kind === "ready" ? null : (
              <Skeleton className="h-64 w-full rounded-xl" />
            )}
            {progressGrid.kind !== "ready"
              ? null
              : laneIds.map((laneId) => (
                  <ProgressLane
                    event={event}
                    key={laneId}
                    laneId={laneId}
                    layout={layout}
                    editing={mode === "marks"}
                    marks={mode === "marks" ? marks : undefined}
                    progress={progressGrid.lanes[laneId]}
                    whatIf={
                      mode === "whatIf" && whatIf
                        ? laneWhatIf(whatIf, laneId)
                        : undefined
                    }
                  />
                ))}
            {mode === "whatIf" && whatIf ? (
              <WhatIfPanel placement="dialog" whatIf={whatIf} />
            ) : null}
          </ResponsiveDialogBody>
          <ResponsiveDialogFooter>
            <Button onClick={closeDialog} type="button">
              {t("progress.done")}
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialog>
      ) : null}
    </section>
  )
}

function ProgressLane({
  event,
  laneId,
  progress,
  layout,
  marks,
  editing,
  whatIf,
}: {
  event: LegendaryEvent
  laneId: LegendaryEventLaneId
  progress: LaneProgressView
  layout: "grid" | "rows"
  marks: ProgressMarksViewModel | undefined
  /** Marks open their menus (else saved marks show read-only). */
  editing: boolean
  whatIf: LaneWhatIf | undefined
}) {
  const { t } = useTranslation("legendaryEvents")
  const columns = useProgressColumns(event[laneId])
  const lane = marks ? laneMarks(marks, laneId, editing) : undefined
  const body =
    progress.status === "noEvent" ? (
      <p
        className="text-sm text-muted-foreground"
        data-testid="progress-no-event"
      >
        {t("progress.noEvent")}
      </p>
    ) : progress.status === "noLane" ? (
      <p
        className="text-sm text-muted-foreground"
        data-testid="progress-no-lane"
      >
        {t("progress.noLane")}
      </p>
    ) : layout === "grid" ? (
      <ProgressGrid
        columns={columns}
        marks={lane}
        progress={progress}
        whatIf={whatIf}
      />
    ) : (
      <ProgressRows
        columns={columns}
        marks={lane}
        progress={progress}
        whatIf={whatIf}
      />
    )

  return (
    <Card
      // Phone rows: clip rather than hide, and no scroll box around them, so the rows' column
      // header sticks to the page under the tab strip and lane picker (LE audit 3 R1).
      className={cn("min-w-0", layout === "rows" && "overflow-clip")}
      data-lane={laneId}
      data-testid="progress-lane"
    >
      <CardHeader>
        <LaneProgressHeader laneId={laneId} progress={progress} />
      </CardHeader>
      <CardContent
        className={cn("min-w-0", layout === "grid" && "overflow-x-auto")}
      >
        {body}
      </CardContent>
    </Card>
  )
}
