// Public API of the token plan feature: the Overview's Next token card, Token plan and Run forecast
// over the plan computed from synced progress, teams, depths and marks (Stage 4).
export { useTokenPlan } from "./model/use-token-plan"
export { useTokenMissionsSource } from "./model/use-token-missions-source"
export {
  NextTokenCard,
  type MarkTokenHandler,
  type StopTeamHandler,
  type BonusMissHandler,
  type TokenShownHandler,
  type OpenTeamsHandler,
} from "./ui/next-token-card"
export { gridStopTeam, tokenMarkOutcome } from "./lib/token-marks"
export { TokenPlanList } from "./ui/token-plan-list"
export type { OpenTeamHandler } from "./ui/token-plan-rows"
export {
  BattleInfoContext,
  type OpenBattleInfo,
} from "./ui/battle-info-context"
export { RunForecastSection } from "./ui/run-forecast"
export { MilestoneGapSection } from "./ui/milestone-gap"
export { currentRunOutlook } from "./lib/current-run-outlook"
export { usePastLastStepText } from "./model/use-past-last-step-text"
export type { RunForecast } from "./lib/run-forecast"
export type { TokenShortfall } from "./lib/token-shortfall"
export {
  buildTokenPlanView,
  type TokenPlanMissionsSource,
  type TokenPlanView,
} from "./lib/token-plan-view"
export {
  NO_WHAT_IF_CELLS,
  applyWhatIf,
  coverTokens,
  toggleWhatIfCell,
  whatIfCellKey,
  type WhatIfCells,
  type WhatIfTokens,
} from "./lib/what-if"
