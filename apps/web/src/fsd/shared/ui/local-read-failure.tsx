import { lazy, Suspense } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"

// The file, not the barrel: tests that mock `@/shared/local-data` still render this.
import { retryFailedLocalReads } from "../local-data/local-read-failures"

// Only a failed read shows it, so its dialog and the reset logic stay out of the startup bundle.
const ResetLocalDataAction = lazy(async () => ({
  default: (await import("./reset-local-data-action")).ResetLocalDataAction,
}))

/** The failure presentation for a local read that failed or timed out, for views without their
 *  own: the localized message (or the view's own `message`), a Retry that re-issues the read, and
 *  Reset local data for when Retry keeps failing. */
export function LocalReadFailure({
  retry,
  message,
}: {
  /** Re-issues the failed read; without one, Retry re-issues every failed local read. */
  retry?: () => void
  message?: string
}) {
  const { t } = useTranslation()
  return (
    <div role="alert" className="flex flex-col items-start gap-2 py-4 text-sm">
      <p className="text-muted-foreground">
        {message ?? t("localData.readFailed")}
      </p>
      <LocalReadRecoveryActions retry={retry} />
    </div>
  )
}

/**
 * Retry, then Reset local data, for a view that already says what failed. Reset is offered at once
 * rather than after a failed Retry: a read reaches this point only after its own automatic retry
 * and a reconnect have failed, and the confirm dialog guards against a stray tap.
 */
export function LocalReadRecoveryActions({ retry }: { retry?: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        data-testid="local-read-retry"
        onClick={retry ?? retryFailedLocalReads}
        size="sm"
        variant="outline"
      >
        {t("localData.retry")}
      </Button>
      <Suspense fallback={null}>
        <ResetLocalDataAction />
      </Suspense>
    </div>
  )
}
