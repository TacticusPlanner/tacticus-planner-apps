import { useTranslation } from "react-i18next"
import { Check } from "lucide-react"
import { Pressable } from "@workspace/ui/components/pressable"
import { cn } from "@workspace/ui/lib/utils"

import { AnnotationMarkIcon } from "@/entities/legendary-event"
import type {
  BattleProgressView,
  LegendaryEventAnnotationStatus,
} from "@/entities/legendary-event"

import type { LaneMarks } from "../../../model/legendary-event/progress/progress-marks"
import {
  battleWhatIfToggles,
  nextBattleMark,
  nextMark,
} from "../../../model/legendary-event/progress/progress-sheet"
import type { LaneWhatIf } from "../../../model/legendary-event/what-if.view-model"

/** What the phone's full-screen sheet is for. */
export type ProgressSheetMode = "whatIf" | "marks"

// One size for every cell in the sheet (feedback Dec 10: 24px filled cleared cells beside 40px
// dashed open ones made the rows ragged).
const CELL = "inline-flex size-9 items-center justify-center rounded-full"

const MARK_RING: Record<LegendaryEventAnnotationStatus, string> = {
  maybeClear: "border-2 border-warning-foreground",
  stopHere: "border-2 border-destructive",
}

/**
 * One cell of the phone's What if or Edit marks sheet. A cleared cell is a grey check, never a
 * control. In What if an open cell is a checkbox (a dashed ring, a filled check once ticked); in
 * Edit marks a tap moves it on to its next mark (none → Maybe clear → Stop here → none), with no
 * menu.
 */
export function SheetCell({
  mode,
  cleared,
  label,
  battleIndex,
  objectiveId,
  wonInSync,
  whatIf,
  marks,
}: {
  mode: ProgressSheetMode
  cleared: boolean
  label: string
  battleIndex: number
  objectiveId: number
  wonInSync: boolean
  whatIf?: LaneWhatIf
  marks?: LaneMarks
}) {
  const { t } = useTranslation("legendaryEvents")
  if (cleared) {
    return (
      <span
        className={cn(CELL, "bg-muted text-muted-foreground")}
        data-cleared="true"
        data-testid="progress-cell"
      >
        <Check aria-hidden="true" className="size-icon-sm" />
        <span className="sr-only">
          {t("progress.cellCleared", { objective: label })}
        </span>
      </span>
    )
  }
  if (mode === "whatIf" && whatIf) {
    const ticked = whatIf.isTicked(battleIndex, objectiveId)
    return (
      <Pressable
        aria-checked={ticked}
        aria-label={t("whatIf.cell", {
          objective: label,
          battle: battleIndex + 1,
        })}
        className={cn(
          CELL,
          ticked
            ? "bg-primary text-primary-foreground"
            : "border border-dashed border-muted-foreground/50"
        )}
        data-cleared="false"
        data-testid="progress-cell"
        data-what-if={ticked}
        onClick={() => whatIf.onToggle(battleIndex, objectiveId, wonInSync)}
        // Each cell is ticked on its own, so it is a checkbox (ui-style-guide rule 3).
        role="checkbox"
      >
        {ticked ? <Check aria-hidden="true" className="size-icon-sm" /> : null}
      </Pressable>
    )
  }
  if (mode === "marks" && marks) {
    const status = marks.statusAt(battleIndex, objectiveId)
    const next = nextMark(status)
    return (
      <Pressable
        aria-label={t("annotations.cycle.cell", {
          objective: label,
          battle: battleIndex + 1,
          mark: t(status ? `annotations.${status}` : "annotations.notMarked"),
          next: t(next ? `annotations.${next}` : "annotations.notMarked"),
        })}
        className={cn(
          CELL,
          status
            ? MARK_RING[status]
            : "border border-dashed border-muted-foreground/50"
        )}
        data-cleared="false"
        data-mark={status ?? undefined}
        data-testid="progress-cell"
        onClick={() => marks.onMarkCell(battleIndex, objectiveId, next)}
      >
        {status ? <AnnotationMarkIcon status={status} /> : null}
      </Pressable>
    )
  }
  return (
    <span
      className={cn(CELL, "border border-dashed border-muted-foreground/50")}
      data-cleared="false"
      data-testid="progress-cell"
    >
      <span className="sr-only">
        {t("progress.cellNotCleared", { objective: label })}
      </span>
    </span>
  )
}

/**
 * A battle's number in the phone's sheet: on a battle sync has not finished it is the row's one
 * tap action (What if: tick every open cell, or clear them once all are ticked; Edit marks: move
 * every open cell on to the next mark). A finished battle's number is plain text.
 */
export function SheetBattleNumber({
  mode,
  battle,
  whatIf,
  marks,
}: {
  mode: ProgressSheetMode
  battle: BattleProgressView
  whatIf?: LaneWhatIf
  marks?: LaneMarks
}) {
  const { t } = useTranslation("legendaryEvents")
  const number = battle.index + 1
  if (battle.complete || (mode === "whatIf" ? !whatIf : !marks)) {
    return (
      <span className="flex size-9 items-center justify-center text-sm font-medium tabular-nums">
        <span className="sr-only">
          {t("progress.battleNumber", { battle: number })}
        </span>
        <span aria-hidden="true">{number}</span>
        {battle.complete ? (
          <span className="sr-only">{t("progress.complete")}</span>
        ) : null}
      </span>
    )
  }
  const onPress = () => {
    if (mode === "whatIf" && whatIf) {
      const wonInSync = battle.cleared[0] === true
      for (const objectiveId of battleWhatIfToggles(battle, (id) =>
        whatIf.isTicked(battle.index, id)
      ))
        whatIf.onToggle(battle.index, objectiveId, wonInSync)
    } else if (marks) {
      marks.onMarkBattle(
        battle,
        nextBattleMark(battle, (id) => marks.statusAt(battle.index, id))
      )
    }
  }
  return (
    <Pressable
      aria-label={t(
        mode === "whatIf" ? "whatIf.battle" : "annotations.cycle.battle",
        { battle: number }
      )}
      className="inline-flex size-9 items-center justify-center rounded-md border text-sm font-medium tabular-nums"
      data-testid="progress-row-action"
      onClick={onPress}
    >
      {number}
    </Pressable>
  )
}
