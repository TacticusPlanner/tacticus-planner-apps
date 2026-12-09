import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"

import type {
  LegendaryEventLane,
  LegendaryEventLaneId,
} from "@/entities/legendary-event"
import { HowToRead } from "@/shared/ui"

import type { LanePotentialViewModel } from "../../model/legendary-event/lane-potential.view-model"
import { RosterPotentialLine } from "./roster-potential-map"

/** A lane's battle count on its Teams board header row, underlined as a link: it opens the battle
 *  info dialog (feedback Dec 9; the kill points per battle moved into that dialog). */
export function LaneBattlesLink({
  laneId,
  lane,
  onViewBattles,
}: {
  laneId: LegendaryEventLaneId
  lane: Pick<LegendaryEventLane, "battlesPoints">
  /** Opens the battle info dialog at the lane's first battle that isn't fully cleared. */
  onViewBattles?: () => void
}) {
  const { t } = useTranslation("legendaryEvents")
  const label = t("laneOverview.battles", { count: lane.battlesPoints.length })
  return onViewBattles ? (
    <Button
      aria-label={t("laneOverview.viewBattles", {
        lane: t(`lanes.${laneId}`),
        count: lane.battlesPoints.length,
      })}
      className="h-auto shrink-0 p-0 text-sm font-normal underline underline-offset-4"
      data-testid="legendary-event-lane-battles"
      onClick={onViewBattles}
      type="button"
      variant="link"
    >
      {label}
    </Button>
  ) : (
    <span
      className="shrink-0 text-sm font-normal text-muted-foreground"
      data-testid="legendary-event-lane-battles"
    >
      {label}
    </span>
  )
}

/** A lane's overview figures, under its Teams board header: the roster potential line, which
 *  opens the potential details. The objectives and their points are the column's table headings. */
export function LaneOverviewFigures({
  laneId,
  lane,
  potential,
  isMobile,
}: {
  laneId: LegendaryEventLaneId
  lane: LegendaryEventLane
  potential: LanePotentialViewModel
  isMobile: boolean
}) {
  return (
    <div
      className="flex min-w-0 flex-col gap-2"
      data-lane={laneId}
      data-testid="legendary-event-lane-figures"
    >
      <RosterPotentialLine isMobile={isMobile} lane={lane} view={potential} />
    </div>
  )
}

/** The "how points work" disclosure, closed until opened. */
export function HowPointsDisclosure() {
  const { t } = useTranslation("legendaryEvents")
  return (
    <HowToRead
      data-testid="legendary-event-how-points"
      summary={t("laneOverview.howPoints.title")}
    >
      {t("laneOverview.howPoints.body")}
    </HowToRead>
  )
}
