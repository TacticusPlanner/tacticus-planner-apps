import type { GoalDetail } from "@/entities/goal"
import { apiIssue } from "@/shared/api"

/** The existing goal holding the contested in-flight slot (`current`) and the goal that was refused it
 *  (`goalId`) when `error` is a `slotOccupied` 409 (from goal create, edit or a status change), else
 *  null. */
export function goalSlotConflict(
  error: unknown
): { current: GoalDetail; goalId?: string } | null {
  const issue = apiIssue(error, "slotOccupied")
  if (typeof issue?.current !== "object" || issue.current === null) return null
  const goalId = issue.extensions.goalId
  return {
    current: issue.current as GoalDetail,
    ...(typeof goalId === "string" ? { goalId } : {}),
  }
}
