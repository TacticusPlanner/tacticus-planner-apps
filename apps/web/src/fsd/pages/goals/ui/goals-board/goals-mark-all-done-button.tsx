import { useTranslation } from "react-i18next"
import { CircleCheck } from "lucide-react"
import { Button } from "@workspace/ui/components/button"

import type { CascadeTarget, useGoalActions } from "@/features/goal-planning"
import { CountBadge } from "@/shared/ui"

/** "Mark all done" in the toolbar's Find slot, on the Reached status only: marks every reached goal
 *  the list's filters show as done, in one request, which its toast can undo. */
export function GoalsMarkAllDoneButton({
  targets,
  actions,
}: {
  /** What it would act on (`markDoneTargets`); empty renders it disabled. */
  targets: CascadeTarget[]
  actions: ReturnType<typeof useGoalActions>
}) {
  const { t } = useTranslation()
  return (
    <Button
      data-testid="goals-mark-all-done"
      disabled={targets.length === 0}
      onClick={() => {
        // The button turns off as soon as the request starts, which would drop keyboard focus.
        document.getElementById("goals-list")?.focus({ preventScroll: true })
        void actions.markDone(targets)
      }}
      variant="outline"
    >
      <CircleCheck data-icon="inline-start" />
      {t("goals.markAllDone")}
      <CountBadge count={targets.length} />
    </Button>
  )
}
