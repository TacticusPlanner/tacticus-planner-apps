import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { Spinner } from "@workspace/ui/components/spinner"

import { usePlayerDataSyncStatus } from "@/features/player-data-sync"

/** Sync with Tacticus and what the last sync said, for a roster that never arrived. */
export function SyncAction() {
  const { t } = useTranslation("common")
  const { isSyncing, statusText, syncDisabled, syncNow } =
    usePlayerDataSyncStatus()
  return (
    <div className="flex flex-col items-center gap-2">
      <Button disabled={syncDisabled} onClick={() => syncNow()}>
        {isSyncing ? (
          <Spinner aria-hidden="true" />
        ) : (
          <RefreshCw aria-hidden="true" />
        )}
        {t("nav.syncWithTacticus")}
      </Button>
      <span className="text-xs text-muted-foreground" role="status">
        {statusText}
      </span>
    </div>
  )
}
