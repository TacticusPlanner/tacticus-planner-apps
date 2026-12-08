import { useTranslation } from "react-i18next"
import { Check, ChevronRight, Circle, Ellipsis } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Pressable } from "@workspace/ui/components/pressable"
import { Progress } from "@workspace/ui/components/progress"
import { cn } from "@workspace/ui/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import { AnnotationMarkIcon } from "@/entities/legendary-event"
import { ObjectiveIcon } from "@/shared/ui"
import type {
  LaneProgressView,
  LegendaryEventAnnotationStatus,
  LegendaryEventLaneId,
} from "@/entities/legendary-event"

import {
  AnnotationMenu,
  BattleAnnotationMenu,
} from "@/features/legendary-event-plan"
import { numberFormat } from "@/shared/lib"

import type { ProgressColumn } from "../../../model/legendary-event/progress/progress-columns"
import { progressHeadingId } from "../../../model/legendary-event/progress/progress-heading"
import type { LaneMarks } from "../../../model/legendary-event/progress/progress-marks"
import type { LaneWhatIf } from "../../../model/legendary-event/what-if.view-model"

export function ProgressColumnIcon({ column }: { column: ProgressColumn }) {
  if (!column.icon) return <Circle aria-hidden="true" className="size-icon" />
  return <ObjectiveIcon icon={column.icon} />
}

/** A cleared / not-cleared cell: an icon plus "cleared" / "not cleared" text, never colour
 *  alone. */
function ClearedCell({ cleared, label }: { cleared: boolean; label: string }) {
  const { t } = useTranslation("legendaryEvents")
  const text = t(cleared ? "progress.cellCleared" : "progress.cellNotCleared", {
    objective: label,
  })
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            "inline-flex size-6 items-center justify-center rounded-full",
            cleared
              ? "bg-(--event-legendary) text-white"
              : "border border-dashed border-muted-foreground/40"
          )}
          data-cleared={cleared}
          data-testid="progress-cell"
        >
          {cleared ? <Check aria-hidden="true" className="size-icon" /> : null}
          <span className="sr-only">{text}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  )
}

/** A not-cleared cell's saved mark, read-only (marks not being edited). */
function MarkedCell({
  label,
  status,
}: {
  label: string
  status: LegendaryEventAnnotationStatus
}) {
  const { t } = useTranslation("legendaryEvents")
  const text = t(`annotations.cell.${status}`, { objective: label })
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className="inline-flex size-6 items-center justify-center rounded-full"
          data-cleared="false"
          data-mark={status}
          data-testid="progress-cell"
        >
          <AnnotationMarkIcon className="size-icon" status={status} />
          <span className="sr-only">{text}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  )
}

/** One grid cell: a cleared cell (or any cell without marks) is a plain indicator; a not-cleared
 *  cell with marks is the control for its Maybe clear / Stop here mark. */
export function ProgressCell({
  cleared,
  label,
  battleIndex,
  objectiveId,
  marks,
  whatIf,
  wonInSync = false,
  touch = false,
}: {
  cleared: boolean
  label: string
  battleIndex: number
  objectiveId: number
  marks: LaneMarks | undefined
  /** What-if mode: a not-cleared cell is a tick toggle instead of its mark. */
  whatIf?: LaneWhatIf
  /** The battle's defeat-all is cleared in sync. */
  wonInSync?: boolean
  touch?: boolean
}) {
  if (!cleared && whatIf) {
    return (
      <WhatIfCell
        label={label}
        battle={battleIndex + 1}
        ticked={whatIf.isTicked(battleIndex, objectiveId)}
        onToggle={() => whatIf.onToggle(battleIndex, objectiveId, wonInSync)}
        touch={touch}
      />
    )
  }
  if (cleared || !marks) return <ClearedCell cleared={cleared} label={label} />
  if (!marks.editable) {
    const status = marks.statusAt(battleIndex, objectiveId)
    return status === null ? (
      <ClearedCell cleared={false} label={label} />
    ) : (
      <MarkedCell label={label} status={status} />
    )
  }
  return (
    <AnnotationMenu
      battle={battleIndex + 1}
      objective={label}
      onChange={(status) => marks.onMarkCell(battleIndex, objectiveId, status)}
      status={marks.statusAt(battleIndex, objectiveId)}
      touch={touch}
    />
  )
}

/** A not-cleared cell in what-if mode: checked when ticked as expected to clear. */
function WhatIfCell({
  label,
  battle,
  ticked,
  onToggle,
  touch,
}: {
  label: string
  battle: number
  ticked: boolean
  onToggle: () => void
  touch: boolean
}) {
  const { t } = useTranslation("legendaryEvents")
  const text = t("whatIf.cell", { objective: label, battle })
  return (
    <Pressable
      aria-checked={ticked}
      aria-label={text}
      className={cn(
        "inline-flex items-center justify-center rounded-full",
        touch ? "size-10" : "size-6",
        ticked
          ? "border-2 border-(--event-legendary) text-(--event-legendary)"
          : "border border-dashed border-muted-foreground/40 hover:border-muted-foreground"
      )}
      data-cleared="false"
      data-testid="progress-cell"
      data-what-if={ticked}
      onClick={onToggle}
      // Each cell is ticked on its own, so it is a checkbox (ui-style-guide rule 3 bans a
      // hand-written aria-pressed).
      role="checkbox"
    >
      {ticked ? <Check aria-hidden="true" className="size-icon" /> : null}
    </Pressable>
  )
}

/** The desktop row action of an incomplete battle: a "⋯" button opening the battle's mark menu. */
export function BattleRowAction({
  battle,
  marks,
}: {
  battle: { index: number; cleared: boolean[] }
  marks: LaneMarks
}) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <BattleAnnotationMenu
      battle={battle.index + 1}
      onChange={(status) => marks.onMarkBattle(battle, status)}
      trigger={
        <Button
          aria-label={t("annotations.rowAction", { battle: battle.index + 1 })}
          data-testid="progress-row-action"
          size="icon-xs"
          type="button"
          variant="ghost"
        >
          <Ellipsis />
        </Button>
      }
    />
  )
}

/** The marks key, shown in the Synced progress heading's one info popover beside the estimates
 *  note (audit E15; LE audit 3, R3: one (i) glyph, not two). */
export function MarksLegend() {
  const { t } = useTranslation("legendaryEvents")
  return (
    <div className="grid gap-1" data-testid="progress-marks-legend">
      <ul className="flex flex-col gap-1">
        <li className="flex items-start gap-2">
          <AnnotationMarkIcon className="mt-0.5 shrink-0" status="maybeClear" />
          <span>{t("annotations.legend.maybeClear")}</span>
        </li>
        <li className="flex items-start gap-2">
          <AnnotationMarkIcon className="mt-0.5 shrink-0" status="stopHere" />
          <span>{t("annotations.legend.stopHere")}</span>
        </li>
      </ul>
      <p>{t("annotations.legend.note")}</p>
    </div>
  )
}

/** A lane's header: its name, points earned of the maximum and a progress bar. An earned value
 *  above the maximum is shown as-is and clamped for the bar. */
export function LaneProgressHeader({
  laneId,
  progress,
}: {
  laneId: LegendaryEventLaneId
  progress: LaneProgressView
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const earned = number.format(progress.pointsEarned)
  const max = number.format(progress.maxPoints)
  const percent =
    progress.maxPoints > 0
      ? Math.min(100, (progress.pointsEarned / progress.maxPoints) * 100)
      : 0
  const lane = t(`lanes.${laneId}`)
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        {/* The scroll margin keeps the heading below the mobile header, the sticky tab strip and lane picker
            when the Overview lane summary scrolls to it. */}
        <h3
          className="scroll-mt-[calc(var(--mobile-sticky-top)+var(--le-tabs-h,3.625rem)+var(--le-lanes-h,3rem)+0.5rem)] font-semibold md:scroll-mt-4"
          id={progressHeadingId(laneId)}
        >
          {lane}
        </h3>
        <span
          className="text-sm font-medium tabular-nums"
          data-testid="progress-lane-total"
        >
          {t("progress.laneTotal", { earned, max })}
        </span>
      </div>
      <Progress
        aria-label={t("progress.laneTotalLabel", { lane, earned, max })}
        // The shared Progress draws `value` but does not forward it to the Radix root, so the
        // accessible value is set here.
        aria-valuenow={Math.round(percent)}
        data-testid="progress-lane-bar"
        indicatorClassName="bg-(--event-legendary)"
        max={100}
        value={percent}
      />
    </div>
  )
}

/** The folded "Battles 1–n cleared" row at the top of a lane's grid, so every lane reads from
 *  battle 1 down (LE audit 3, R6); pressing it shows or hides those rows. */
export function ClearedBattlesToggle({
  count,
  expanded,
  onToggle,
}: {
  count: number
  expanded: boolean
  onToggle: () => void
}) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <Button
      aria-expanded={expanded}
      className="w-full justify-start text-muted-foreground"
      onClick={onToggle}
      size="sm"
      type="button"
      variant="ghost"
    >
      <ChevronRight
        aria-hidden
        className={cn("transition-transform", expanded && "rotate-90")}
      />
      {t(count === 1 ? "progress.clearedFirst" : "progress.clearedLeading", {
        last: count,
      })}
      <span className="ml-auto text-xs">
        {t(expanded ? "progress.hideCleared" : "progress.showCleared")}
      </span>
    </Button>
  )
}
