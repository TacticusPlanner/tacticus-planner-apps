import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { CircleAlert } from "lucide-react"
import { Alert, AlertAction, AlertTitle } from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"

/** A failed read or save (ui-style-guide rule 13): a destructive Alert with the message and, when
 *  the read can be repeated, a Retry. Local reads use `LocalReadFailure` instead. */
export function ErrorAlert({
  children,
  onRetry,
  retryLabel,
  testId,
}: {
  children: ReactNode
  onRetry?: () => void
  /** Defaults to "Retry". */
  retryLabel?: string
  testId?: string
}) {
  const { t } = useTranslation()
  return (
    <Alert data-testid={testId} variant="destructive">
      <CircleAlert aria-hidden="true" />
      <AlertTitle>{children}</AlertTitle>
      {onRetry ? (
        <AlertAction>
          <Button onClick={onRetry} size="sm" type="button" variant="outline">
            {retryLabel ?? t("localData.retry")}
          </Button>
        </AlertAction>
      ) : null}
    </Alert>
  )
}
