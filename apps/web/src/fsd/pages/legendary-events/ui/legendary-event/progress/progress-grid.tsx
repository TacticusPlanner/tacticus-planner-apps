import { useState } from "react"
import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"

import type {
  BattleProgressView,
  LaneProgressView,
} from "@/entities/legendary-event"

import type { ProgressColumn } from "../../../model/legendary-event/progress/progress-columns"
import type { LaneMarks } from "../../../model/legendary-event/progress/progress-marks"
import type { LaneWhatIf } from "../../../model/legendary-event/what-if.view-model"
import { splitLeadingCleared } from "../../../model/legendary-event/progress/progress-order"
import {
  BattleRowAction,
  ClearedBattlesToggle,
  ProgressCell,
  ProgressColumnIcon,
} from "./progress-parts"
import { HintTrigger } from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

/** Desktop: one lane's battles (rows in battle order, the cleared ones from battle 1 folded behind
 *  one "Battles 1–n cleared" row) by defeat-all and the five objectives, each
 *  row ending with its points earned of the maximum and its high score. Cleared state and points
 *  are read-only; with editable `marks`, a not-cleared cell opens its mark menu and an incomplete row ends
 *  with a "⋯" row action. */
export function ProgressGrid({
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
    <tr
      className={cn(
        "border-b last:border-0",
        battle.complete && "bg-(--event-legendary)/10 text-muted-foreground"
      )}
      data-battle={battle.index + 1}
      data-complete={battle.complete}
      data-testid="progress-row"
      key={battle.index}
    >
      <th
        className="py-0.5 pr-1 text-left font-medium tabular-nums"
        scope="row"
      >
        <span className="sr-only">
          {t("progress.battleNumber", { battle: battle.index + 1 })}
        </span>
        <span aria-hidden="true">{battle.index + 1}</span>
        {battle.complete ? (
          <span className="sr-only">{t("progress.complete")}</span>
        ) : null}
      </th>
      {battle.cleared.map((cleared, index) => (
        <td className="p-0.5 text-center" key={index}>
          <ProgressCell
            battleIndex={battle.index}
            cleared={cleared}
            label={columns[index]?.label ?? ""}
            marks={marks}
            objectiveId={index}
            whatIf={whatIf}
            wonInSync={battle.cleared[0] === true}
          />
        </td>
      ))}
      <td className="py-0.5 pl-1 text-right whitespace-nowrap">
        <span className="tabular-nums" data-testid="progress-row-points">
          {t("progress.battlePoints", {
            earned: number.format(battle.pointsEarned),
            max: number.format(battle.maxPoints),
          })}
        </span>
        {/* "Best", named in a hint: "High" alone was unexplained (LE audit 2, P2). */}
        {battle.highScore > 0 ? (
          <HintTrigger
            className="ml-auto flex w-fit text-xs text-muted-foreground"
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
      </td>
      {marks?.editable ? (
        <td className="py-0.5 pl-1 text-right">
          {battle.complete ? null : (
            <BattleRowAction battle={battle} marks={marks} />
          )}
        </td>
      ) : null}
    </tr>
  )
  return (
    <table className="w-full text-sm" data-testid="progress-grid">
      <thead>
        <tr className="border-b">
          <th className="py-1 pr-1 text-left font-medium" scope="col">
            <span className="sr-only">{t("progress.battle")}</span>
            <span aria-hidden="true">#</span>
          </th>
          {columns.map((column, index) => {
            const label = t("progress.columnLabel", {
              objective: column.label,
              points: column.points,
            })
            return (
              <th
                className="px-0.5 py-1 font-normal"
                data-testid="progress-column"
                key={index}
                scope="col"
              >
                {/* Named on hover and on tap (audit X4). */}
                <HintTrigger label={label}>
                  <span className="flex flex-col items-center gap-0.5">
                    <ProgressColumnIcon column={column} />
                    <span
                      aria-hidden="true"
                      className="text-xs text-muted-foreground tabular-nums"
                    >
                      {column.points}
                    </span>
                  </span>
                </HintTrigger>
              </th>
            )
          })}
          <th className="py-1 pl-1 text-right font-medium" scope="col">
            {t("progress.points")}
          </th>
          {marks?.editable ? (
            <th className="w-7 py-1" scope="col">
              <span className="sr-only">
                {t("annotations.rowActionHeader")}
              </span>
            </th>
          ) : null}
        </tr>
      </thead>
      <tbody>
        {leading.length > 0 ? (
          <tr data-testid="progress-cleared-divider">
            <td colSpan={columns.length + (marks?.editable ? 3 : 2)}>
              <ClearedBattlesToggle
                count={leading.length}
                expanded={showCleared}
                onToggle={() => setShowCleared((open) => !open)}
              />
            </td>
          </tr>
        ) : null}
        {showCleared ? leading.map(renderRow) : null}
        {rest.map(renderRow)}
      </tbody>
    </table>
  )
}
