import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { Card, CardContent } from "@workspace/ui/components/card"
import { Spinner } from "@workspace/ui/components/spinner"

import { useLocalReadFailing } from "@/shared/local-data"
import { LocalReadRecoveryActions } from "@/shared/ui"

export function EventsCalendarState({
  state,
  onRetry,
}: {
  state: "loading" | "error" | "empty"
  onRetry?: () => void
}) {
  const { t } = useTranslation("events")
  // The calendar comes from the device's game catalog: a broken local store gets the same
  // Retry + Reset local data as every other failed local read.
  const localFailing = useLocalReadFailing()

  if (state === "loading") {
    return (
      <div
        className="flex min-h-48 items-center justify-center"
        data-testid="events-calendar-loading"
      >
        <Spinner className="size-icon-lg" />
      </div>
    )
  }

  const key = state === "error" ? "states.error" : "states.empty"

  return (
    <Card data-testid={`events-calendar-${state}`}>
      <CardContent className="grid justify-items-center gap-4 py-10 text-center text-muted-foreground">
        <p>{t(key)}</p>
        {state === "error" && localFailing ? (
          <LocalReadRecoveryActions retry={onRetry} />
        ) : null}
        {state === "error" && !localFailing && onRetry ? (
          <Button onClick={onRetry} variant="outline">
            {t("states.retry")}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  )
}
