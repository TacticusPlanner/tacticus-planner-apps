import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"

// The file, not the barrel: tests that mock `@/shared/local-data` still render this.
import { useLocalDataReset } from "../local-data/use-local-data-reset"
import { ConfirmationDialog } from "./confirmation-dialog"

/** "Reset local data" and its confirm: deletes the planner's databases on this device and reloads,
 *  keeping the user signed in. */
export function ResetLocalDataAction() {
  const { t } = useTranslation()
  const reset = useLocalDataReset()
  const waiting = reset.step === "blocked" || reset.step === "stuck"

  return (
    <>
      <Button
        data-testid="local-data-reset"
        onClick={reset.open}
        size="sm"
        variant="ghost"
      >
        {t("localData.reset.action")}
      </Button>
      <ConfirmationDialog
        cancelLabel={waiting ? t("common.close") : t("common.cancel")}
        confirmLabel={
          waiting
            ? t("localData.reset.reloadAnyway")
            : t("localData.reset.confirm")
        }
        confirmTestId="local-data-reset-confirm"
        confirmVariant={waiting ? "default" : "destructive"}
        data-testid="local-data-reset-dialog"
        description={t("localData.reset.description")}
        onCancel={reset.cancel}
        onConfirm={waiting ? reset.reloadNow : reset.confirm}
        open={reset.step !== "closed"}
        pending={reset.step === "resetting"}
        title={t("localData.reset.title")}
      >
        {waiting ? (
          <p
            className="text-sm text-muted-foreground"
            data-testid="local-data-reset-waiting"
            role="status"
          >
            {reset.step === "blocked"
              ? t("localData.reset.blocked")
              : t("localData.reset.stuck")}
          </p>
        ) : null}
      </ConfirmationDialog>
    </>
  )
}
