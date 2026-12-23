import type { ReactNode } from "react"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import { PageHeaderSettings, PageToolbar } from "@/shared/ui"

/** The Goals page toolbar (ui-style-guide rule 2, goals-navigation spec). Find: the project
 *  scope (the shared project select, first like on every page that scopes by project), the status
 *  and Type filters, Select goals, Mark all done on the Reached status and, on mobile, Reorder. View: Layout,
 *  Group by, Sort and Season fit (neither on Done) and, while grouped, Collapse/Expand all; on mobile they sit in the
 *  View sheet, behind an icon button. Actions: Create goal (an icon button on phones, so the
 *  project select keeps row 1 next to View and Create goal). Planning settings is the page header's Settings button. The
 *  bulk actions live in the select bar while select mode is on. */
export function GoalsToolbar({
  projectScope,
  statusFilter,
  filters,
  seasonFit,
  createGoal,
  planningSettings,
  reorderToggle,
  selectToggle,
  markAllDone,
  layoutToggle,
  groupBy,
  sort,
  collapseToggle,
}: {
  projectScope: ReactNode
  statusFilter: ReactNode
  filters: ReactNode
  /** The Season fit select (goal-season-fit); absent on the Done status. */
  seasonFit?: ReactNode
  createGoal: ReactNode
  planningSettings: ReactNode
  reorderToggle: ReactNode
  selectToggle: ReactNode
  /** Mark all done, on the Reached status only. */
  markAllDone?: ReactNode
  layoutToggle: ReactNode
  groupBy: ReactNode
  /** Absent on the Done status, whose order is fixed. */
  sort?: ReactNode
  collapseToggle?: ReactNode
}) {
  const isMobile = useIsMobile()

  return (
    <>
      <PageHeaderSettings>{planningSettings}</PageHeaderSettings>
      <PageToolbar
        actions={createGoal}
        compactView
        find={
          <>
            {projectScope}
            {statusFilter}
            <div data-testid="goals-filter-group">{filters}</div>
            {isMobile ? reorderToggle : null}
            {selectToggle}
            {markAllDone}
          </>
        }
        testId="goals-toolbar"
        viewTestId="goals-view-options"
        view={
          <>
            {layoutToggle}
            {groupBy}
            {sort}
            {seasonFit}
            {collapseToggle}
          </>
        }
      />
    </>
  )
}
