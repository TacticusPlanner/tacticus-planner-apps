import { useId, useMemo, useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { ChevronDown, Plus, Sparkles } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { cn } from "@workspace/ui/lib/utils"

import { MAX_TEAMS_PER_LANE } from "@/entities/legendary-event"
import type {
  LegendaryEvent,
  LegendaryEventLaneId,
} from "@/entities/legendary-event"
import type { TeamSuggestionsState } from "@/features/legendary-event-plan"
import { CountBadge } from "@/shared/ui"
import { storedPreference, useStoredPreference } from "@/shared/lib"

import { parseTeamSort } from "../../../model/legendary-event/teams/team-sort"
import {
  laneTeamActions,
  totalSuggestions,
} from "../../../model/legendary-event/teams/selected-teams"
import type { LaneTeamAction } from "../../../model/legendary-event/teams/selected-teams"
import type { TeamEditorLauncher } from "../../../model/legendary-event/teams/team-editor-launcher"
import { LANE_GRID, LAST_OF_THREE } from "../overview/lane-grid"
import { TeamSortMenu } from "./team-sort-menu"
import { TeamsSection } from "./teams-section"
import type { TeamsViewModel } from "./teams-section"

/** The team cards' sort, per browser, for every lane. */
const TEAMS_SORT = storedPreference("legendaryEvents", "teamsSort")

/**
 * The Teams tab's Selected teams (feedback Dec 10): a section of its own under the board, with a
 * heading that holds Suggest teams, Create team and the sort for every shown lane, then one card
 * per shown lane, laid out like the board's lanes. With more than one lane shown, Suggest teams
 * and Create team first ask which lane in a small menu.
 */
export function SelectedTeams({
  event,
  laneIds,
  teams,
  editor,
  suggestions,
  runOrder,
}: {
  event: LegendaryEvent
  /** The shown lanes, in lane order. */
  laneIds: readonly LegendaryEventLaneId[]
  teams: TeamsViewModel
  editor: TeamEditorLauncher
  /** Each shown lane's default Suggest teams proposals (for the counts). */
  suggestions: Partial<Record<LegendaryEventLaneId, TeamSuggestionsState>>
  /** Each played team's first token in the token plan; undefined while the plan is not ready. */
  runOrder?: ReadonlyMap<string, number>
}) {
  const { t } = useTranslation("legendaryEvents")
  const titleId = useId()
  const reasonId = useId()
  const [sort, setSort] = useStoredPreference(TEAMS_SORT, parseTeamSort)
  // Bumped on every sort pick, so a lane holding its order after a depth edit lets go.
  const [sortVersion, setSortVersion] = useState(0)
  // The open Suggest teams dialog: its lane and mount key (a fresh mount resets its toggles).
  const [suggesting, setSuggesting] = useState<{
    laneId: LegendaryEventLaneId
    key: number
  } | null>(null)
  const { state, estimates } = teams
  const lanes = useMemo(
    () => laneTeamActions(laneIds, state, estimates, suggestions),
    [laneIds, state, estimates, suggestions]
  )
  if (state.kind === "hidden") return null

  const total = totalSuggestions(lanes)
  const anyCanSuggest = lanes.some((lane) => lane.canSuggest)
  const openSuggestions = (laneId: LegendaryEventLaneId) =>
    setSuggesting((current) => ({ laneId, key: (current?.key ?? 0) + 1 }))
  const createTeam = (laneId: LegendaryEventLaneId) =>
    editor.openTeamEditor({ laneId })

  return (
    <section
      aria-labelledby={titleId}
      className="@container/board flex min-w-0 flex-col gap-3"
      data-testid="legendary-event-selected-teams"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold" id={titleId}>
          {t("teams.title")}
        </h2>
        {state.kind === "ready" ? (
          <div
            className="flex flex-wrap items-center gap-2"
            data-testid="legendary-event-teams-actions"
          >
            {!anyCanSuggest ? (
              <span className="text-xs text-muted-foreground" id={reasonId}>
                {t("suggestions.needsEstimates")}
              </span>
            ) : null}
            <LaneAction
              available={(lane) => lane.canSuggest}
              button={(open) => (
                <Button
                  aria-describedby={anyCanSuggest ? undefined : reasonId}
                  aria-label={
                    total === null
                      ? undefined
                      : t("suggestions.buttonWithCount", { count: total })
                  }
                  data-testid="legendary-event-suggest-teams"
                  disabled={!anyCanSuggest}
                  onClick={open}
                  variant="outline"
                >
                  <Sparkles />
                  {t("suggestions.button")}
                  {/* No badge at 0: a "0" reads as an error (audit T5); the label still says it. */}
                  {total === null ? null : (
                    <CountBadge
                      count={total}
                      testId="legendary-event-suggest-teams-count"
                    />
                  )}
                  {open ? null : <ChevronDown aria-hidden />}
                </Button>
              )}
              itemExtra={(lane) =>
                lane.suggestions !== null && lane.suggestions > 0 ? (
                  <CountBadge className="ml-auto" count={lane.suggestions} />
                ) : null
              }
              lanes={lanes}
              onPick={openSuggestions}
              testId="legendary-event-suggest-teams-lane"
            />
            <LaneAction
              available={(lane) => lane.canCreate}
              button={(open) => (
                <Button
                  data-testid="legendary-event-add-team"
                  disabled={lanes.every((lane) => !lane.canCreate)}
                  onClick={open}
                >
                  <Plus />
                  {t("teams.add")}
                  {open ? null : <ChevronDown aria-hidden />}
                </Button>
              )}
              itemExtra={(lane) =>
                lane.canCreate ? null : (
                  <span className="ml-auto text-xs text-muted-foreground">
                    {t("teams.laneFull", { max: MAX_TEAMS_PER_LANE })}
                  </span>
                )
              }
              lanes={lanes}
              onPick={createTeam}
              testId="legendary-event-add-team-lane"
            />
            {lanes.some((lane) => lane.teamCount > 1) ? (
              <TeamSortMenu
                onChange={(next) => {
                  setSortVersion((version) => version + 1)
                  setSort(next)
                }}
                value={sort}
              />
            ) : null}
          </div>
        ) : null}
      </div>
      <div
        className={cn(
          "grid min-w-0 grid-cols-1 items-start gap-3",
          LANE_GRID[laneIds.length]
        )}
      >
        {laneIds.map((laneId, index) => (
          <TeamsSection
            className={
              laneIds.length === 3 && index === 2 ? LAST_OF_THREE : undefined
            }
            editor={editor}
            key={laneId}
            lane={event[laneId]}
            laneId={laneId}
            onSuggestClose={() => setSuggesting(null)}
            runOrder={runOrder}
            sort={sort}
            sortVersion={sortVersion}
            suggestKey={suggesting?.laneId === laneId ? suggesting.key : null}
            teams={teams}
          />
        ))}
      </div>
    </section>
  )
}

/** A heading action for one lane: with one lane shown the button acts on it; with more, it opens
 *  a small menu that asks which lane (a lane it can't act on is disabled, with why). */
function LaneAction({
  lanes,
  button,
  available,
  itemExtra,
  onPick,
  testId,
}: {
  lanes: readonly LaneTeamAction[]
  /** The button; `open` acts on the only lane, and is undefined when it opens the menu. */
  button: (open?: () => void) => ReactNode
  available: (lane: LaneTeamAction) => boolean
  itemExtra: (lane: LaneTeamAction) => ReactNode
  onPick: (laneId: LegendaryEventLaneId) => void
  testId: string
}) {
  const { t } = useTranslation("legendaryEvents")
  const [only] = lanes
  if (lanes.length === 1 && only) return button(() => onPick(only.laneId))
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{button()}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuLabel>{t("teams.pickLane")}</DropdownMenuLabel>
        {lanes.map((lane) => (
          <DropdownMenuItem
            data-lane={lane.laneId}
            data-testid={testId}
            disabled={!available(lane)}
            key={lane.laneId}
            onSelect={() => onPick(lane.laneId)}
          >
            {t(`lanes.${lane.laneId}`)}
            {itemExtra(lane)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
