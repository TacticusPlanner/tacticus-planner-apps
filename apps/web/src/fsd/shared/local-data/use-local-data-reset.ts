import { useState } from "react"

import { reportLocalDataReset } from "./local-read-failures"
import { reloadPage, resetLocalData } from "./reset-local-data"

/** Where the reset flow is: closed, asking to confirm, deleting, or waiting on a blocker. */
export type LocalDataResetStep =
  "closed" | "confirming" | "resetting" | "blocked" | "stuck"

/**
 * The "Reset local data" flow: confirm, delete both databases, reload. A delete that another tab
 * blocks keeps the dialog open with a Reload now; the page also reloads by itself once the
 * blocker goes away. Nothing here waits without a bound (see `resetLocalData`).
 */
export function useLocalDataReset() {
  const [step, setStep] = useState<LocalDataResetStep>("closed")

  async function confirm() {
    setStep("resetting")
    const outcome = await resetLocalData()
    reportLocalDataReset(outcome.status)
    if (outcome.status === "deleted") {
      reloadPage()
      return
    }
    setStep(outcome.status)
    void outcome.finished.then(reloadPage)
  }

  return {
    step,
    open: () => setStep("confirming"),
    // Closing while a blocked delete is queued leaves it queued; the page still reloads once it
    // goes through, since the data is half gone by then.
    cancel: () => setStep("closed"),
    confirm: () => void confirm(),
    reloadNow: reloadPage,
  }
}
