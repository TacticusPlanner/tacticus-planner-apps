import { useTranslation } from "react-i18next"
import { RefreshCw } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Spinner } from "@workspace/ui/components/spinner"

import { usePlayerDataSyncStatus } from "@/features/player-data-sync"

/**
 * The run tab's sync line under the Next token heading (LE audit 4, R3): when the last sync was
 * ("Last synced 12 minutes ago", or the running sync's progress) and Sync now, so the play → sync →
 * next token loop closes on the tab instead of in the bottom nav or Ctrl+K. The plan wizard shows the
 * same line under its target heading.
 */
export function RunSyncLine({
  testId = "next-token-sync",
}: {
  testId?: string
}) {
  const { t } = useTranslation("legendaryEvents")
  const { isSyncing, statusText, syncDisabled, syncNow } =
    usePlayerDataSyncStatus()
  return (
    // Sync now stays beside the status: a longer one ("Refresh required · …") wraps next to it
    // instead of adding a row, so the card below doesn't move when a sync starts or ends.
    <span className="flex items-center gap-x-2" data-testid={testId}>
      <span
        aria-live="polite"
        className="min-w-0"
        data-testid={`${testId}-status`}
      >
        {statusText}
      </span>
      <Button
        className="h-auto shrink-0 px-0"
        disabled={syncDisabled}
        onClick={() => syncNow()}
        type="button"
        variant="link"
      >
        {isSyncing ? (
          <Spinner aria-hidden="true" />
        ) : (
          <RefreshCw aria-hidden="true" />
        )}
        {t("tokenPlan.nextToken.syncNow")}
      </Button>
    </span>
  )
}
