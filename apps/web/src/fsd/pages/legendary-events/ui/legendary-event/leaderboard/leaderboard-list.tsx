import { useTranslation } from "react-i18next"

import type {
  LeaderboardFigure,
  LeaderboardRow,
  LegendaryEventLaneId,
  LegendaryEventUnit,
} from "@/entities/legendary-event"
import { numberFormat } from "@/shared/lib"

import type { LeaderboardGoalsViewModel } from "../../../model/legendary-event/legendary-event-page.view-model"
import {
  LeaderboardRank,
  LeaderboardRarity,
  LeaderboardRowActions,
  LeaderboardUnit,
  ObjectiveIndicator,
} from "./leaderboard-parts"
import { useCappedRows } from "./use-capped-rows"
import { useClearsText } from "../../../model/legendary-event/leaderboard/leaderboard.view-model"
import type {
  LeaderboardClears,
  ObjectiveChip,
} from "../../../model/legendary-event/leaderboard/leaderboard.view-model"

/** Mobile: one lane's leaderboard as row cards (portrait, name, rarity and rank, the actions menu
 *  in the corner, the objective icon indicators, the shown points figure and "Objectives: N ·
 *  Clears: ~n"). */
export function LeaderboardList({
  rows,
  objectives,
  figure,
  nameOf,
  clearsOf,
  goals,
  laneId,
  onAddToTeam,
}: {
  rows: readonly LeaderboardRow[]
  objectives: readonly ObjectiveChip[]
  figure: LeaderboardFigure
  nameOf: (unit: LegendaryEventUnit) => string
  clearsOf?: (unitId: string) => LeaderboardClears
  goals: LeaderboardGoalsViewModel
  laneId: LegendaryEventLaneId
  onAddToTeam?: (unitId: string, laneId: LegendaryEventLaneId) => void
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const clearsText = useClearsText()
  const { shown, showAll } = useCappedRows(rows, `${laneId}:${rows.length}`)

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <ul
        className="flex min-w-0 flex-col gap-2"
        data-testid="leaderboard-list"
      >
        {shown.map((row) => (
          <li
            className="flex min-w-0 flex-col gap-2 rounded-xl border p-2.5"
            data-ownership={row.ownership}
            data-testid="leaderboard-row"
            data-unit={row.unit.id}
            key={row.unit.id}
          >
            <div className="flex min-w-0 items-center justify-between gap-2">
              <LeaderboardUnit
                goalLines={goals.badgeLines(row.unit.id)}
                name={nameOf(row.unit)}
                previewed={goals.previewed.has(row.unit.id)}
                row={row}
              />
              <span className="-my-1.5 -mr-1.5 flex shrink-0 items-center gap-1">
                <LeaderboardRarity row={row} />
                <LeaderboardRank row={row} />
                <LeaderboardRowActions
                  name={nameOf(row.unit)}
                  onCreateGoal={() => goals.onCreateGoal(row.unit.id, laneId)}
                  addToTeam={
                    onAddToTeam
                      ? {
                          laneIds: [laneId],
                          nameLane: false,
                          onSelect: (lane) => onAddToTeam(row.unit.id, lane),
                        }
                      : undefined
                  }
                  size="card"
                />
              </span>
            </div>
            <div className="flex min-w-0 items-center justify-between gap-2">
              <span className="flex items-center gap-1">
                {row.objectives.map((met, index) => (
                  <ObjectiveIndicator
                    icon={objectives[index]?.icon}
                    key={index}
                    label={objectives[index]?.label ?? ""}
                    met={met}
                  />
                ))}
              </span>
              <span className="flex shrink-0 flex-col items-end text-sm">
                <span
                  className="font-semibold tabular-nums"
                  data-testid="leaderboard-points"
                >
                  {t(`leaderboard.${figure}Value`, {
                    points: number.format(
                      figure === "remaining"
                        ? row.remainingPoints
                        : row.pointsPerBattle
                    ),
                  })}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  <span data-testid="leaderboard-objectives">
                    {t("leaderboard.objectivesValue", {
                      count: number.format(row.objectivesCount),
                    })}
                  </span>
                  {clearsOf ? (
                    <>
                      <span aria-hidden="true">{" · "}</span>
                      <ClearsValue
                        clears={clearsOf(row.unit.id)}
                        text={clearsText}
                      />
                    </>
                  ) : null}
                </span>
              </span>
            </div>
          </li>
        ))}
      </ul>
      {showAll}
    </div>
  )
}

function ClearsValue({
  clears,
  text,
}: {
  clears: LeaderboardClears
  text: (clears: LeaderboardClears) => string
}) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <span data-clears={clears.kind} data-testid="leaderboard-clears">
      {t("estimates.clearsValue", { value: text(clears) })}
      {clears.kind === "pending" ? (
        <span className="sr-only">{t("estimates.clearsLoading")}</span>
      ) : null}
    </span>
  )
}
