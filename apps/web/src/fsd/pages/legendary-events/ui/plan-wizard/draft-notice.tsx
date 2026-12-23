import { useState } from "react"
import { useTranslation } from "react-i18next"
import { RefreshCw } from "lucide-react"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"

import { ConfirmationDialog } from "@/shared/ui"

/**
 * What changed about the draft since the user last looked at it: a sync brought a newer roster (the
 * plan keeps the one it started from until Update plan), or the draft was started on an earlier
 * visit and can be started over, after a confirm since that can't be undone.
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
  const [confirming, setConfirming] = useState(false)
  if (!onUpdate && !restored) return null
  return (
    <div className="flex flex-col gap-2">
      {onUpdate ? (
        <Alert data-testid="plan-wizard-update" variant="info">
          <RefreshCw aria-hidden="true" />
          <AlertTitle>{t("planWizard.draft.newer")}</AlertTitle>
          {/* Under the text: beside it, the label covers the text on a phone. */}
          <AlertDescription className="pt-1.5">
            <Button onClick={onUpdate} size="sm" variant="outline">
              {t("planWizard.draft.update")}
            </Button>
          </AlertDescription>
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
            onClick={() => setConfirming(true)}
            type="button"
            variant="link"
          >
            {t("planWizard.draft.startOver")}
          </Button>
        </p>
      ) : null}
      <ConfirmationDialog
        cancelLabel={t("planWizard.draft.cancel")}
        confirmLabel={t("planWizard.draft.startOver")}
        confirmTestId="plan-wizard-start-over-confirm"
        data-testid="plan-wizard-start-over"
        description={t("planWizard.draft.startOverLost")}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false)
          onStartOver()
        }}
        open={confirming}
        title={t("planWizard.draft.startOverTitle")}
      />
    </div>
  )
}
