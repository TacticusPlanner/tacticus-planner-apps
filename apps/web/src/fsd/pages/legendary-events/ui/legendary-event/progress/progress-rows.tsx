import { useState } from "react"
import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import type {
  BattleProgressView,
  LaneProgressView,
} from "@/entities/legendary-event"

import { BattleAnnotationMenu } from "@/features/legendary-event-plan"

import type { ProgressColumn } from "../../../model/legendary-event/progress/progress-columns"
import type { LaneMarks } from "../../../model/legendary-event/progress/progress-marks"
import type { LaneWhatIf } from "../../../model/legendary-event/what-if.view-model"
import { splitLeadingCleared } from "../../../model/legendary-event/progress/progress-order"
import {
  ClearedBattlesToggle,
  ProgressCell,
  ProgressColumnIcon,
} from "./progress-parts"
import { HintTrigger } from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

// One grid for the header and every row (rows are subgrids), so the auto-sized points column is
// as wide as its widest entry and the six cell columns line up from row to row.
const TABLE_GRID =
  "grid grid-cols-[2.5rem_repeat(6,minmax(0,1fr))_auto] gap-x-1"
const ROW_GRID = "col-span-full grid grid-cols-subgrid"

/** Mobile: one compact row per battle (number, six cells, points earned) under a sticky header
 *  row that shows the column icons once, in battle order with the cleared ones from battle 1
 *  folded behind one "Battles 1–n cleared" row. Cleared state and points are read-only; saved marks always show; with editable `marks`, a
 *  not-cleared cell opens its mark menu and an incomplete row's battle number is its row action,
 *  with 40px touch targets. */
export function ProgressRows({
  progress,
  columns,
  marks,
  whatIf,
}: {
  progress: LaneProgressView
  columns: readonly ProgressColumn[]
  marks?: LaneMarks
  /** What-if mode: not-cleared cells tick instead of opening their marks. */
  whatIf?: LaneWhatIf
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const { leading, rest } = splitLeadingCleared(progress.battles)
  const [showCleared, setShowCleared] = useState(false)
  const renderRow = (battle: BattleProgressView) => (
    <li
      className={cn(
        ROW_GRID,
        "items-center border-b py-1 last:border-0",
        battle.complete && "bg-(--event-legendary)/10 text-muted-foreground"
      )}
      data-battle={battle.index + 1}
      data-complete={battle.complete}
      data-testid="progress-row"
      key={battle.index}
    >
      {marks?.editable && !battle.complete ? (
        <BattleAnnotationMenu
          battle={battle.index + 1}
          onChange={(status) => marks.onMarkBattle(battle, status)}
          touch
          trigger={
            <Pressable
              variant="art"
              aria-label={t("annotations.rowAction", {
                battle: battle.index + 1,
              })}
              className="inline-flex size-10 items-center justify-center rounded-md border text-sm font-medium tabular-nums"
              data-testid="progress-row-action"
            >
              {battle.index + 1}
            </Pressable>
          }
        />
      ) : (
        <span className="text-sm font-medium tabular-nums">
          <span className="sr-only">
            {t("progress.battleNumber", { battle: battle.index + 1 })}
          </span>
          <span aria-hidden="true">{battle.index + 1}</span>
          {battle.complete ? (
            <span className="sr-only">{t("progress.complete")}</span>
          ) : null}
        </span>
      )}
      {battle.cleared.map((cleared, index) => (
        <span className="flex justify-center" key={index}>
          <ProgressCell
            battleIndex={battle.index}
            cleared={cleared}
            label={columns[index]?.label ?? ""}
            marks={marks}
            objectiveId={index}
            whatIf={whatIf}
            wonInSync={battle.cleared[0] === true}
            touch
          />
        </span>
      ))}
      <span className="text-right text-xs whitespace-nowrap">
        <span
          className="font-medium tabular-nums"
          data-testid="progress-row-points"
        >
          {t("progress.battlePoints", {
            earned: number.format(battle.pointsEarned),
            max: number.format(battle.maxPoints),
          })}
        </span>
        {/* "Best", named in a hint: "High" alone was unexplained (LE audit 2, P2). */}
        {battle.highScore > 0 ? (
          // A touch hit area of 44px over the 16px line, as the shared buttons grow theirs
          // (LE audit 3, R2).
          <HintTrigger
            className="relative ml-auto flex w-fit text-muted-foreground pointer-coarse:after:absolute pointer-coarse:after:-inset-x-1 pointer-coarse:after:-inset-y-3.5"
            data-testid="progress-row-high-score"
            label={t("progress.highScoreHint", {
              score: number.format(battle.highScore),
            })}
          >
            {t("progress.highScore", {
              score: number.format(battle.highScore),
            })}
          </HintTrigger>
        ) : null}
      </span>
    </li>
  )
  return (
    <div className={cn(TABLE_GRID, "min-w-0")} data-testid="progress-rows">
      <div
        aria-hidden="true"
        className={cn(
          ROW_GRID,
          // Under the lane picker, which ends 5.875rem below the sticky top (tab strip at 0, picker at
          // 2.875rem), so the column icons stay readable down the lane (LE audit 3, R1).
          "sticky top-[calc(var(--mobile-sticky-top)+5.875rem)] z-10 items-center border-b bg-background py-1.5 text-xs text-muted-foreground"
        )}
        data-testid="progress-rows-header"
      >
        <span>#</span>
        {columns.map((column, index) => (
          <HintTrigger
            className="justify-center"
            key={index}
            label={column.label}
          >
            <span className="flex flex-col items-center">
              <ProgressColumnIcon column={column} />
              <span aria-hidden="true" className="tabular-nums">
                {column.points}
              </span>
            </span>
          </HintTrigger>
        ))}
        <span className="text-right">{t("progress.points")}</span>
      </div>
      <ol className={cn(ROW_GRID, "min-w-0")}>
        {leading.length > 0 ? (
          <li className="col-span-full" data-testid="progress-cleared-divider">
            <ClearedBattlesToggle
              count={leading.length}
              expanded={showCleared}
              onToggle={() => setShowCleared((open) => !open)}
            />
          </li>
        ) : null}
        {showCleared ? leading.map(renderRow) : null}
        {rest.map(renderRow)}
      </ol>
    </div>
  )
}
