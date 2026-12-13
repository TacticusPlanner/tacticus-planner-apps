import type { TFunction } from "i18next"

import {
  battleRuns,
  battlesLeft,
  compactBattleRuns,
  formatBattleRuns,
} from "@/entities/legendary-event"
import type { BattleRun, ClearEstimate } from "@/entities/legendary-event"

/** What the depth stepper shows (design D5): the manual depth when one is stored (or there is no
 *  estimate), else the estimate. An estimate of 0 leaves the stepper empty, so + starts at 1. */
export type ClearDepthDisplay =
  | { kind: "manual"; stepperValue: number | null }
  | { kind: "estimate"; stepperValue: number | null; estimate: ClearEstimate }

export function clearDepthDisplay(
  manualDepth: number | null,
  estimate: ClearEstimate | null
): ClearDepthDisplay {
  if (manualDepth !== null || !estimate) {
    return { kind: "manual", stepperValue: manualDepth }
  }
  return {
    kind: "estimate",
    stepperValue: estimate.depth >= 1 ? estimate.depth : null,
    estimate,
  }
}

/** Whether a depth edit started from a shown estimate (the override log, design D8). */
export function editStartsFromEstimate(
  manualDepth: number | null,
  estimate: ClearEstimate | null
): boolean {
  return manualDepth === null && estimate !== null
}

/** The editor footer's depth line (spec: the editor keeps its summary in view): the manual depth,
 *  else the estimate (marked estimated), else unset. */
export type ClearDepthSummary =
  | { kind: "manual"; depth: number }
  | { kind: "estimate"; depth: number }
  | { kind: "unset" }

export function clearDepthSummary(
  manualDepth: number | null,
  estimate: ClearEstimate | null
): ClearDepthSummary {
  if (manualDepth !== null) return { kind: "manual", depth: manualDepth }
  if (estimate) return { kind: "estimate", depth: estimate.depth }
  return { kind: "unset" }
}

/** Whether the estimate's sure and stretch depths differ from its headline depth. */
export function hasRange(
  estimate: Pick<ClearEstimate, "depth" | "sureDepth" | "stretchDepth">
): boolean {
  return (
    estimate.sureDepth !== estimate.depth ||
    estimate.stretchDepth !== estimate.depth
  )
}

/**
 * The create team tray's depth pill on a phone (create team B, feedback Dec 10), like the team
 * card's: the battles left to play, from the first one the covered objectives haven't cleared to
 * the depth ("4–8"), `list` when battles cleared after a gap split them ("4, 12", REQ-300),
 * "estimate" when no depth is set by hand. Cleared means every battle up to the depth is already
 * done; unset means neither a depth nor an estimate.
 */
export type DraftDepthPill =
  | { kind: "unset" }
  | { kind: "none"; estimated: boolean }
  | { kind: "done"; cleared: number }
  | { kind: "range"; from: number; to: number; estimated: boolean }
  | { kind: "list"; runs: BattleRun[]; estimated: boolean }

export function draftDepthPill(
  summary: ClearDepthSummary,
  cleared: number,
  clearedAfterGap: readonly number[] = []
): DraftDepthPill {
  if (summary.kind === "unset") return { kind: "unset" }
  const estimated = summary.kind === "estimate"
  if (summary.depth === 0 && cleared === 0) return { kind: "none", estimated }
  const runs = battleRuns(battlesLeft(cleared, clearedAfterGap, summary.depth))
  const [only] = runs
  if (!only) return { kind: "done", cleared }
  if (runs.length === 1)
    return { kind: "range", from: only.from, to: only.to, estimated }
  return { kind: "list", runs, estimated }
}

/** A depth pill's battles to play when a gap splits them, short enough for a phone: "4, 12", or
 *  "4 +3" past two runs. */
function battleListShort(
  runs: readonly BattleRun[],
  t: TFunction<"legendaryEvents">
): string {
  const { shown, more } = compactBattleRuns(runs)
  return more > 0
    ? t("teams.depthBar.rangeMore", { first: shown, count: more })
    : shown
}

/** The kinds a depth pill can show, the team card's and the create team tray's alike. */
type DepthPillKind =
  | { kind: "unset" }
  | { kind: "none" }
  | { kind: "done"; cleared: number }
  | { kind: "range"; from: number; to: number }
  | { kind: "list"; runs: BattleRun[] }

/** A depth pill's short text and its spoken state: "4–12" and "Battles 4–12 to play", "4, 12"
 *  and "Battles 4, 12 to play", "Cleared", "No depth" or "Can't clear". */
export function depthPillLabels(
  pill: DepthPillKind,
  t: TFunction<"legendaryEvents">
): { text: string; state: string } {
  switch (pill.kind) {
    case "unset": {
      return {
        text: t("teams.depthBar.unsetShort"),
        state: t("teams.depthBar.unset"),
      }
    }
    case "none": {
      return {
        text: t("teams.depthBar.cannotClearShort"),
        state: t("teams.depthBar.cannotClear"),
      }
    }
    case "done": {
      return {
        text: t("teams.depthBar.doneShort"),
        state: t("teams.depthBar.doneLabel", { cleared: pill.cleared }),
      }
    }
    case "list": {
      return {
        text: battleListShort(pill.runs, t),
        state: t("teams.depthBar.rangeListLabel", {
          battles: formatBattleRuns(pill.runs),
        }),
      }
    }
    default: {
      return {
        text:
          pill.from === pill.to
            ? t("teams.depthBar.rangeOne", { battle: pill.to })
            : t("teams.depthBar.rangeFrom", { from: pill.from, to: pill.to }),
        state: t("teams.depthBar.rangeLabel", { from: pill.from, to: pill.to }),
      }
    }
  }
}
