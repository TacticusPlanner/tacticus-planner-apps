import { useCallback } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "@workspace/ui/lib/toast"
import type { Progression, Rank } from "@workspace/game-domain"

import { crossLaneFigure, crossLaneTotal } from "@/entities/legendary-event"
import type {
  CrossLaneLeaderboardRow,
  LeaderboardFigure,
  LeaderboardRow,
  LeaderboardUnitRow,
  LegendaryEventLaneId,
  LegendaryEventUnit,
} from "@/entities/legendary-event"
import { csvLines } from "@/shared/lib"
import type { CsvCell } from "@/shared/lib"
import { progressionText } from "@/shared/ui"

import type {
  LeaderboardClears,
  ObjectiveChip,
  ObjectiveChipGroup,
} from "./leaderboard.view-model"

/** The localized text a leaderboard CSV is written in: names, headers and the locked marker. */
export interface LeaderboardCsvText {
  unitName: (unit: LegendaryEventUnit) => string
  progression: (value: Progression) => string
  rank: (rank: Rank) => string
  lane: (laneId: LegendaryEventLaneId) => string
  /** "Remaining" or "Per battle". */
  figure: string
  locked: string
  unit: string
  progressionHeader: string
  rankHeader: string
  objectives: string
  clears: string
  /** "Alpha (Remaining)". */
  laneFigure: (lane: string) => string
  /** "Alpha objectives". */
  laneObjectives: (lane: string) => string
  /** "Total (Remaining)". */
  total: string
}

/** Name, progression ("Legendary 5★") and rank ("Diamond III", or "Locked"); blank where
 *  ownership is unknown. */
function unitCells(
  row: LeaderboardUnitRow,
  text: LeaderboardCsvText
): CsvCell[] {
  return [
    text.unitName(row.unit),
    row.progression === undefined ? null : text.progression(row.progression),
    row.rank
      ? text.rank(row.rank)
      : row.ownership === "locked"
        ? text.locked
        : null,
  ]
}

function figureOf(row: LeaderboardRow, figure: LeaderboardFigure): number {
  return figure === "remaining" ? row.remainingPoints : row.pointsPerBattle
}

/** The clears depth as a number; blank without an estimate or while it loads. */
function clearsCell(clears: LeaderboardClears): CsvCell {
  return clears.kind === "estimate" ? clears.depth : null
}

/**
 * A lane leaderboard as CSV, in the columns and order the table shows (spec: copy the leaderboard
 * as CSV): unit, progression, rank, one true/false column per objective, the shown points figure,
 * the objectives count, and the estimated clears when that column is shown.
 */
export function laneLeaderboardCsv(
  rows: readonly LeaderboardRow[],
  {
    figure,
    objectives,
    clearsOf,
    text,
  }: {
    figure: LeaderboardFigure
    objectives: readonly Pick<ObjectiveChip, "label">[]
    clearsOf?: (unitId: string) => LeaderboardClears
    text: LeaderboardCsvText
  }
): string {
  const header = [
    text.unit,
    text.progressionHeader,
    text.rankHeader,
    ...objectives.map(({ label }) => label),
    text.figure,
    text.objectives,
    ...(clearsOf ? [text.clears] : []),
  ]
  return csvLines(
    header,
    rows.map((row) => [
      ...unitCells(row, text),
      ...objectives.map((_, index) => row.objectives[index] ?? false),
      figureOf(row, figure),
      row.objectivesCount,
      ...(clearsOf ? [clearsCell(clearsOf(row.unit.id))] : []),
    ])
  )
}

/**
 * The cross-lane leaderboard as CSV: unit, progression, rank, the shown figure on each shown lane
 * (blank where the lane doesn't allow the unit), their total, then each lane's met objectives
 * ("Flying; Psyker").
 */
export function crossLaneLeaderboardCsv(
  rows: readonly CrossLaneLeaderboardRow[],
  {
    figure,
    laneIds,
    groups,
    text,
  }: {
    figure: LeaderboardFigure
    laneIds: readonly LegendaryEventLaneId[]
    groups: readonly Pick<ObjectiveChipGroup, "laneId" | "chips">[]
    text: LeaderboardCsvText
  }
): string {
  const chipsOf = (laneId: LegendaryEventLaneId) =>
    groups.find((group) => group.laneId === laneId)?.chips ?? []
  const header = [
    text.unit,
    text.progressionHeader,
    text.rankHeader,
    ...laneIds.map((laneId) => text.laneFigure(text.lane(laneId))),
    text.total,
    ...laneIds.map((laneId) => text.laneObjectives(text.lane(laneId))),
  ]
  return csvLines(
    header,
    rows.map((row) => [
      ...unitCells(row, text),
      ...laneIds.map((laneId) => crossLaneFigure(row, laneId, figure) ?? null),
      crossLaneTotal(row, figure, laneIds),
      ...laneIds.map((laneId) =>
        row.lanes[laneId]
          ? chipsOf(laneId)
              .filter((chip) => row.satisfiedKeys.includes(chip.key))
              .map((chip) => chip.label)
              .join("; ")
          : null
      ),
    ])
  )
}

/** The CSV text in the player's language for the shown figure. */
export function useLeaderboardCsvText(
  unitName: (unit: LegendaryEventUnit) => string
): (figure: LeaderboardFigure) => LeaderboardCsvText {
  const { t } = useTranslation(["legendaryEvents", "progression"])
  return useCallback(
    (figure) => {
      const figureLabel = t(`legendaryEvents:leaderboard.${figure}`)
      return {
        unitName,
        progression: (value) => progressionText(t, value),
        rank: (rank) => t(`progression:ranks.${rank}`),
        lane: (laneId) => t(`legendaryEvents:lanes.${laneId}`),
        figure: figureLabel,
        locked: t("legendaryEvents:leaderboard.locked"),
        unit: t("legendaryEvents:leaderboard.unit"),
        progressionHeader: t("legendaryEvents:leaderboard.progression"),
        rankHeader: t("legendaryEvents:leaderboard.rank"),
        objectives: t("legendaryEvents:leaderboard.objectives"),
        clears: t("legendaryEvents:estimates.clears"),
        laneFigure: (lane) =>
          t("legendaryEvents:leaderboard.csv.laneFigure", {
            lane,
            figure: figureLabel,
          }),
        laneObjectives: (lane) =>
          t("legendaryEvents:leaderboard.laneObjectives", { lane }),
        total: t("legendaryEvents:leaderboard.csv.total", {
          figure: figureLabel,
        }),
      }
    },
    [t, unitName]
  )
}

/** Copies CSV text to the clipboard, with a toast saying whether it worked. */
export function useCopyLeaderboardCsv(): (csv: string) => Promise<void> {
  const { t } = useTranslation("legendaryEvents")
  return useCallback(
    async (csv) => {
      try {
        await navigator.clipboard.writeText(csv)
        toast.success(t("leaderboard.csv.copied"))
      } catch {
        toast.error(t("leaderboard.csv.copyFailed"))
      }
    },
    [t]
  )
}
