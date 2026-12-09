import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Skeleton } from "@workspace/ui/components/skeleton"

import type {
  LegendaryEvent,
  LegendaryEventLaneId,
} from "@/entities/legendary-event"
import { ErrorAlert } from "@/shared/ui"
import { useUnitFactionName, useUnitSearchNames } from "@/shared/unit-name"

import type {
  LeaderboardViewModel,
  ProgressGridViewModel,
} from "../../../model/legendary-event/legendary-event-page.view-model"
import { LeaderboardControls } from "./leaderboard-controls"
import { LeaderboardList } from "./leaderboard-list"
import { LeaderboardEmptyBody, LeaderboardRankInfo } from "./leaderboard-parts"
import { LeaderboardTable } from "./leaderboard-table"
import {
  laneClearsOf,
  laneLeaderboardBody,
  leaderboardFigure,
  shownTeamUnitIds,
  useLeaderboardUnitName,
  useObjectiveChips,
} from "../../../model/legendary-event/leaderboard/leaderboard.view-model"
import { clearLeaderboardFilters } from "../../../model/legendary-event/leaderboard/leaderboard-filters"
import {
  laneLeaderboardCsv,
  useCopyLeaderboardCsv,
  useLeaderboardCsvText,
} from "../../../model/legendary-event/leaderboard/leaderboard-csv"

/**
 * The Eligibility leaderboard of one lane tab, after the Synced progress grid: every unit the lane
 * allows with ownership, objective indicators, the shown points figure, the objectives count and
 * the unit's estimated clears (hidden when clear estimates are unavailable).
 * `layout` picks the desktop table or the mobile row cards; the filters and toggles come from the
 * page orchestrator and are shared with the Overview leaderboard.
 */
export function LeaderboardSection({
  event,
  laneId,
  leaderboard,
  progressGrid,
  layout,
}: {
  event: LegendaryEvent
  laneId: LegendaryEventLaneId
  leaderboard: LeaderboardViewModel
  progressGrid: ProgressGridViewModel
  layout: "table" | "list"
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const nameOf = useLeaderboardUnitName()
  const searchNamesOf = useUnitSearchNames()
  const factionNameOf = useUnitFactionName()
  const objectiveChips = useObjectiveChips()
  const ready = leaderboard.kind === "ready"
  const rosterAvailable = ready && leaderboard.rosterAvailable
  const groups = objectiveChips(event, [laneId], progressGrid)
  const objectives = groups[0]?.chips ?? []
  const figure = leaderboardFigure(leaderboard)
  const clearFilter = () => clearLeaderboardFilters(leaderboard)
  const clearSearch = () => leaderboard.onQueryChange("")
  const clearsOf = laneClearsOf(leaderboard.clears, laneId)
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
    const result = laneLeaderboardBody(leaderboard.rowsByLane[laneId], {
      query: leaderboard.query,
      searchNamesOf,
      factionNameOf,
      onlyUnlocked: rosterAvailable && leaderboard.onlyUnlocked,
      objectiveKeys: leaderboard.selectedObjectives,
      teamUnitIds: shownTeamUnitIds(leaderboard, [laneId]),
      figure,
      nameOf,
      locale: i18n.language,
    })
    if (result.kind === "rows") {
      onCopyCsv = () =>
        void copyCsv(
          laneLeaderboardCsv(result.rows, {
            figure,
            objectives,
            clearsOf,
            text: csvText(figure),
          })
        )
    }
    body =
      result.kind === "rows" ? (
        layout === "table" ? (
          <LeaderboardTable
            clearsOf={clearsOf}
            figure={figure}
            goals={leaderboard.goals}
            laneId={laneId}
            nameOf={nameOf}
            objectives={objectives}
            onAddToTeam={leaderboard.onAddToTeam}
            rows={result.rows}
          />
        ) : (
          <LeaderboardList
            clearsOf={clearsOf}
            figure={figure}
            goals={leaderboard.goals}
            laneId={laneId}
            nameOf={nameOf}
            objectives={objectives}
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
      aria-labelledby="legendary-event-leaderboard-title"
      className="flex min-w-0 flex-col gap-3"
      data-lane={laneId}
      data-testid="legendary-event-leaderboard"
    >
      <div className="flex items-center gap-1">
        <h2
          className="text-lg font-semibold"
          id="legendary-event-leaderboard-title"
        >
          {t("leaderboard.title")}
        </h2>
        <LeaderboardRankInfo crossLane={false} />
      </div>
      <LeaderboardControls
        goals={leaderboard.goals}
        groups={groups}
        onCopyCsv={onCopyCsv}
        progressAvailable={!ready || leaderboard.progressAvailable}
        rosterAvailable={!ready || rosterAvailable}
        state={leaderboard}
      />
      <div data-lane={laneId} data-testid="leaderboard-lane">
        {body}
      </div>
    </section>
  )
}
