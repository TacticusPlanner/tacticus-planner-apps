import { startTransition, useOptimistic } from "react"
import { useTranslation } from "react-i18next"
import { ChevronDown } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"

import { LEGENDARY_EVENT_LANE_IDS } from "@/entities/legendary-event"
import type { LegendaryEventLaneId } from "@/entities/legendary-event"

import { toggleVisibleLane } from "../../../model/legendary-event/overview/event-board.view-model"

/** The leaderboard's lane multi-select: a dropdown of lane checkboxes, naming the one lane shown,
 *  "All lanes" or the count. The last checked lane stays checked. */
export function LeaderboardLanePicker({
  laneIds,
  onToggle,
}: {
  laneIds: readonly LegendaryEventLaneId[]
  onToggle: (laneId: LegendaryEventLaneId, shown: boolean) => void
}) {
  const { t } = useTranslation("legendaryEvents")
  // The checkboxes show a tap at once; the leaderboard follows in a transition, so a tap never
  // waits on its re-render.
  const [shown, showLanes] = useOptimistic(laneIds)
  const [onlyLane] = shown
  const summary =
    shown.length === LEGENDARY_EVENT_LANE_IDS.length
      ? t("leaderboard.lanesAll")
      : shown.length === 1 && onlyLane
        ? t(`lanes.${onlyLane}`)
        : t("leaderboard.lanesCount", { count: shown.length })
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label={`${t("leaderboard.lanes")}: ${summary}`}
          data-testid="leaderboard-lane-picker"
          variant="outline"
        >
          {summary}
          <ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {LEGENDARY_EVENT_LANE_IDS.map((laneId) => {
          const checked = shown.includes(laneId)
          return (
            <DropdownMenuCheckboxItem
              checked={checked}
              data-lane={laneId}
              data-testid="leaderboard-lane-option"
              disabled={checked && shown.length === 1}
              key={laneId}
              onCheckedChange={(next) =>
                startTransition(() => {
                  showLanes(
                    toggleVisibleLane(shown, laneId, next === true) ?? shown
                  )
                  onToggle(laneId, next === true)
                })
              }
              // Keeps the menu open so several lanes can be toggled in one go.
              onSelect={(event) => event.preventDefault()}
            >
              {t(`lanes.${laneId}`)}
            </DropdownMenuCheckboxItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
