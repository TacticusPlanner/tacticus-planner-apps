import type { LegendaryEventLaneId } from "@/entities/legendary-event"
import { whatIfCellKey } from "@/features/legendary-event-tokens"
import type {
  TokenPlanView,
  WhatIfCells,
} from "@/features/legendary-event-tokens"

import { buildCurrentRunStatusModel } from "./current-run-status.view-model"
import type {
  CurrentRunStatusModel,
  RunStatusGoal,
  RunStatusRow,
} from "./current-run-status.view-model"
import type { RunStatusViewModel } from "./legendary-event-page.view-model"

type Synced = Extract<RunStatusViewModel, { kind: "synced" }>

/** One resource, now and at the end of the run, before and with the ticked battles. */
interface WhatIfRow {
  key: RunStatusRow["key"]
  now: { from: number; to: number }
  /** Null without a forecast. */
  end: { from: number; to: number } | null
}

/** What the ticked battles change (spec: what-if on the run tab). */
export interface WhatIfSummary {
  /** Ticked battles. */
  battles: number
  /** The tokens they take: the fewest teams meeting each battle's ticks (`useWhatIfTokens`). */
  tokens: number
  endRun: CurrentRunStatusModel["endRun"]
  rows: WhatIfRow[]
  /** The next points milestone with the ticks. */
  milestone: Synced["milestone"]
  /** The character step line with the ticks; null without a forecast. */
  goal: RunStatusGoal | null
}

/** The run tab's what-if mode: ticked cells, never saved. */
export interface WhatIfViewModel {
  cells: WhatIfCells
  onToggle: (
    laneId: LegendaryEventLaneId,
    battleIndex: number,
    objectiveId: number,
    wonInSync: boolean
  ) => void
  onReset: () => void
  /** Null until a cell is ticked. */
  summary: WhatIfSummary | null
}

export function buildWhatIfSummary({
  battles,
  tokens,
  base,
  whatIf,
}: {
  battles: number
  tokens: number
  base: { runStatus: Synced; view: TokenPlanView }
  whatIf: { runStatus: Synced; view: TokenPlanView }
}): WhatIfSummary {
  const before = buildCurrentRunStatusModel(base.runStatus, base.view)
  const after = buildCurrentRunStatusModel(whatIf.runStatus, whatIf.view)
  return {
    battles,
    tokens,
    endRun: after.endRun,
    rows: after.rows.map((row, index) => {
      const from = before.rows[index]
      return {
        key: row.key,
        now: { from: from?.now ?? row.now, to: row.now },
        end:
          row.end === null
            ? null
            : { from: from?.end ?? from?.now ?? row.end, to: row.end },
      }
    }),
    milestone: after.milestone,
    goal: after.goal,
  }
}

/** One lane's what-if cells for the progress grid. */
export interface LaneWhatIf {
  isTicked: (battleIndex: number, objectiveId: number) => boolean
  onToggle: (
    battleIndex: number,
    objectiveId: number,
    wonInSync: boolean
  ) => void
}

export function laneWhatIf(
  whatIf: WhatIfViewModel,
  laneId: LegendaryEventLaneId
): LaneWhatIf {
  return {
    isTicked: (battleIndex, objectiveId) =>
      whatIf.cells.has(whatIfCellKey(laneId, battleIndex, objectiveId)),
    onToggle: (battleIndex, objectiveId, wonInSync) =>
      whatIf.onToggle(laneId, battleIndex, objectiveId, wonInSync),
  }
}
