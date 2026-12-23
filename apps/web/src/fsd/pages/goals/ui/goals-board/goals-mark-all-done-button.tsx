import { useState } from "react"
import { useTranslation } from "react-i18next"
import { CircleCheck } from "lucide-react"
import { Button } from "@workspace/ui/components/button"

import type { CascadeTarget, useGoalActions } from "@/features/goal-planning"
import { ConfirmationDialog, CountBadge } from "@/shared/ui"

/** "Mark all done" in the toolbar's Find slot, on the Reached status only: marks every reached goal
 *  the list's filters show as done, in one request. It asks first, because nothing on the page brings
 *  a done goal back. */
export function GoalsMarkAllDoneButton({
  targets,
  actions,
}: {
  /** What it would act on (`markDoneTargets`); empty renders it disabled. */
  targets: CascadeTarget[]
  actions: ReturnType<typeof useGoalActions>
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  // What the dialog asked about: the live targets empty as soon as the request starts.
  const [asked, setAsked] = useState<CascadeTarget[]>([])
  return (
    <>
      <Button
        data-testid="goals-mark-all-done"
        disabled={targets.length === 0}
        onClick={() => {
          setAsked(targets)
          setOpen(true)
        }}
        variant="outline"
      >
        <CircleCheck data-icon="inline-start" />
        {t("goals.markAllDone.button")}
        <CountBadge count={targets.length} />
      </Button>
      <ConfirmationDialog
        cancelLabel={t("goals.markAllDone.cancel")}
        confirmLabel={t("goals.markAllDone.confirm", { count: asked.length })}
        confirmTestId="goals-mark-all-done-confirm"
        confirmVariant="default"
        data-testid="goals-mark-all-done-dialog"
        description={t("goals.markAllDone.description", {
          count: asked.length,
        })}
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false)
          void actions.setStatusMany(asked, "Completed")
        }}
        open={open}
        title={t("goals.markAllDone.title", { count: asked.length })}
      />
    </>
  )
}
