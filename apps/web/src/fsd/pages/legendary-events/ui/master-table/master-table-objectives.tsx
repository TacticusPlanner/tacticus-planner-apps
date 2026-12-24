import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import { LANE_TONE, LEGENDARY_EVENT_LANE_IDS } from "@/entities/legendary-event"
import type {
  LegendaryEventLaneId,
  MasterTableCell,
} from "@/entities/legendary-event"
import { HintTrigger, ObjectiveIcon } from "@/shared/ui"

import type {
  EventObjective,
  EventObjectives,
} from "../../model/master-table/use-event-objectives"

interface CellLane {
  laneId: LegendaryEventLaneId
  /** "Alpha: Flying, No Resilient", the text the icons stand for. */
  text: string
  objectives: { objective: EventObjective; met: boolean }[]
}

/** The lanes that allow the unit, each with its objectives and whether the unit meets them. */
function useCellObjectives() {
  const { t } = useTranslation("legendaryEvents")
  return (cell: MasterTableCell, objectives: EventObjectives): CellLane[] =>
    LEGENDARY_EVENT_LANE_IDS.flatMap((laneId) => {
      const lane = cell.lanes[laneId]
      if (!lane) return []
      const met = objectives[laneId].filter(({ index }) =>
        lane.satisfied.includes(index)
      )
      return [
        {
          laneId,
          text: t("masterTable.cell.laneObjectives", {
            lane: t(`lanes.${laneId}`),
            objectives:
              met.length > 0
                ? met.map(({ label }) => label).join(", ")
                : t("masterTable.cell.noObjectives"),
          }),
          objectives: objectives[laneId].map((objective) => ({
            objective,
            met: met.includes(objective),
          })),
        },
      ]
    })
}

/**
 * A desktop cell's objectives: one line per lane that allows the unit, each objective's icon at
 * full strength when the unit meets it and faded when not, as on an event's own leaderboard.
 * Hovering a line names them. One tooltip per line, not per icon: the table shows thousands.
 */
export function MasterTableCellObjectives({
  cell,
  objectives,
}: {
  cell: MasterTableCell
  objectives: EventObjectives
}) {
  const lanes = useCellObjectives()(cell, objectives)
  return (
    <span className="inline-flex flex-col gap-1">
      {lanes.map((lane) => (
        <Tooltip key={lane.laneId}>
          <TooltipTrigger asChild>
            <span data-lane={lane.laneId} data-testid="master-table-objectives">
              <LaneIcons lane={lane} />
              <span className="sr-only">{lane.text}</span>
            </span>
          </TooltipTrigger>
          <TooltipContent>
            <LaneHint lane={lane} />
          </TooltipContent>
        </Tooltip>
      ))}
    </span>
  )
}

/** A phone card's objectives for one event: its lanes side by side, wrapping when three don't fit.
 *  A tap names them. */
export function MasterTableLineObjectives({
  cell,
  objectives,
}: {
  cell: MasterTableCell
  objectives: EventObjectives
}) {
  const lanes = useCellObjectives()(cell, objectives)
  if (lanes.length === 0) return null
  return (
    <HintTrigger
      className="flex-wrap gap-x-4 gap-y-1"
      data-testid="master-table-objectives"
      hint={
        <span className="flex flex-col gap-3">
          {lanes.map((lane) => (
            <LaneHint key={lane.laneId} lane={lane} />
          ))}
        </span>
      }
      label={lanes.map((lane) => lane.text).join(". ")}
      touchTarget
    >
      {lanes.map((lane) => (
        <LaneIcons key={lane.laneId} lane={lane} />
      ))}
    </HintTrigger>
  )
}

function LaneIcons({ lane }: { lane: CellLane }) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <span aria-hidden="true" className="inline-flex items-center gap-1">
      <span
        className={cn(
          "w-12 text-left text-xs font-medium",
          LANE_TONE[lane.laneId].text
        )}
      >
        {t(`lanes.${lane.laneId}`)}
      </span>
      {lane.objectives.map(({ objective, met }) => (
        <ObjectiveIcon
          icon={objective.icon}
          key={objective.index}
          muted={!met}
        />
      ))}
    </span>
  )
}

/** The lane's name, then one line per objective: its icon and whether the unit meets it. */
function LaneHint({ lane }: { lane: CellLane }) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <span className="flex flex-col gap-1">
      <span className="font-medium">{t(`lanes.${lane.laneId}`)}</span>
      {lane.objectives.map(({ objective, met }) => (
        <span className="flex items-center gap-2" key={objective.index}>
          <ObjectiveIcon icon={objective.icon} muted={!met} />
          {t(met ? "leaderboard.objectiveMet" : "leaderboard.objectiveNotMet", {
            objective: objective.label,
          })}
        </span>
      ))}
    </span>
  )
}
