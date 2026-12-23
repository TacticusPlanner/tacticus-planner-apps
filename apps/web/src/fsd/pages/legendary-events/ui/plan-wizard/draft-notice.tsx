import { useTranslation } from "react-i18next"
import { RefreshCw } from "lucide-react"
import { Alert, AlertAction, AlertTitle } from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"

/**
 * What changed about the draft since the user last looked at it: a sync brought a newer roster (the
 * plan keeps the one it started from until Update plan), or the draft was started on an earlier
 * visit and can be started over.
 */
export function DraftNotice({
  restored,
  onUpdate,
  onStartOver,
}: {
  restored: boolean
  /** Absent while the plan already uses the last sync. */
  onUpdate: (() => void) | undefined
  onStartOver: () => void
}) {
  const { t } = useTranslation("legendaryEvents")
  if (!onUpdate && !restored) return null
  return (
    <div className="flex flex-col gap-2">
      {onUpdate ? (
        <Alert data-testid="plan-wizard-update" variant="info">
          <RefreshCw aria-hidden="true" />
          <AlertTitle>{t("planWizard.draft.newer")}</AlertTitle>
          <AlertAction>
            <Button onClick={onUpdate} size="sm" variant="outline">
              {t("planWizard.draft.update")}
            </Button>
          </AlertAction>
        </Alert>
      ) : null}
      {restored ? (
        <p
          className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground"
          data-testid="plan-wizard-restored"
        >
          {t("planWizard.draft.restored")}
          <Button
            className="h-auto px-0"
            onClick={onStartOver}
            type="button"
            variant="link"
          >
            {t("planWizard.draft.startOver")}
          </Button>
        </p>
      ) : null}
    </div>
  )
}
