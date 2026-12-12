import { LocalReadRecoveryActions } from "@/shared/ui"
import { useLocalReadFailing } from "@/shared/local-data"

/** A Home card's own "Couldn't load …" line. While a local read is failing (the card's data comes
 *  from the device's databases) it also offers Retry and Reset local data, the same recovery as
 *  every other failed local read; a failure from the server alone keeps the plain line. */
export function HomeCardFailure({
  message,
  "data-testid": testId,
}: {
  message: string
  "data-testid": string
}) {
  const localFailing = useLocalReadFailing()
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-sm text-destructive" data-testid={testId}>
        {message}
      </p>
      {localFailing ? <LocalReadRecoveryActions /> : null}
    </div>
  )
}
