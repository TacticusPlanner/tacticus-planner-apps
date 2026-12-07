import { useState } from "react"
import type { RefObject } from "react"
import { useTranslation } from "react-i18next"
import { Camera } from "lucide-react"
import { toast } from "@workspace/ui/lib/toast"
import { IconButton } from "@workspace/ui/components/icon-button"

import { captureElementPng, downloadBlob } from "../lib"
import { CAPTURE_IGNORE } from "./capture-ignore"

/** Downloads a PNG of `element`. */
async function savePng(element: HTMLElement, fileName: string) {
  downloadBlob(await captureElementPng(element), `${fileName}.png`)
}

/**
 * Saves a PNG of `target` (a card with its title), leaving out anything marked with `CAPTURE_IGNORE`,
 * including this button. A failure shows a toast. `modern-screenshot` loads on the first capture.
 */
export function CaptureButton({
  target,
  fileName,
  label,
}: {
  target: RefObject<HTMLElement | null>
  /** Without the extension. */
  fileName: string
  /** The accessible name and tooltip, e.g. "Save Magnus as an image". */
  label: string
}) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)

  const capture = () => {
    const element = target.current
    if (!element || busy) return
    setBusy(true)
    void savePng(element, fileName)
      .catch(() => toast.error(t("capture.failed")))
      .finally(() => setBusy(false))
  }

  return (
    <IconButton
      {...CAPTURE_IGNORE}
      disabled={busy}
      label={label}
      onClick={capture}
      variant="outline"
    >
      <Camera />
    </IconButton>
  )
}
