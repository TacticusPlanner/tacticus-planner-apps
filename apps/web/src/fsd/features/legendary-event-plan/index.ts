// Public API of the Legendary Event plan feature: the teams per lane (editor, picker, clear
// depth), team suggestions, the Maybe clear / Stop here marks on the Synced progress grid,
// the run inputs drawer and the plan's notes. Every write goes through the entity's shared plan
// write queue.
export {
  useLegendaryEventPlan,
  type LegendaryEventPlanActions,
} from "./model/use-legendary-event-plan"
export {
  depthEstimateContext,
  estimateSnapshot,
  type DepthEstimateContext,
} from "./model/depth-estimate-context"
export type { PickerEstimates, PickerGoalsPreview } from "./model/team-picker"
export { assertLaneHasRoom, laneTeams } from "./model/plan-patches"
export { defaultTeamName } from "./model/team-editor-draft"
export { TeamEditorDialog } from "./ui/team-editor-dialog"
export { ClearDepthField } from "./ui/clear-depth-field"
export { ClearDepthEditor } from "./ui/clear-depth-editor"
export {
  depthPillLabels,
  editStartsFromEstimate,
} from "./model/clear-depth-display"
export { TeamSuggestionsDialog } from "./ui/team-suggestions-dialog"
export {
  MAX_SUGGESTIONS_SHOWN,
  useTeamSuggestionCount,
} from "./model/use-team-suggestions"
export {
  buildTeamSuggestionsState,
  DEFAULT_SUGGESTION_TOGGLES,
} from "./model/team-suggestions-state"
export type {
  TeamSuggestionsSource,
  TeamSuggestionsState,
} from "./model/team-suggestions-state"
export { useAnnotations } from "./model/use-annotations"
export { AnnotationMenu } from "./ui/annotation-menu"
export { BattleAnnotationMenu } from "./ui/battle-annotation-menu"
export {
  RunInputsDrawer,
  RunInputsForm,
  RunInputsInline,
} from "./ui/run-inputs-drawer"
export { RunMissionsQuickInput } from "./ui/run-missions-quick-input"
export { useShowPaidOptions } from "./model/use-show-paid-options"
export { LegendaryEventSettingsButton } from "./ui/legendary-event-settings"
export { UnitTileSettingsProvider } from "./ui/unit-tile-settings-provider"
export { PlanNotesCard } from "./ui/plan-notes-card"
