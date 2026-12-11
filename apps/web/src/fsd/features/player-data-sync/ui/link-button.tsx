import { lazy, Suspense, useState } from "react"
import { MonitorDown } from "lucide-react"
import { useTranslation } from "react-i18next"
import { IconButton } from "@workspace/ui/components/icon-button"

import { useAnalyticsActions } from "@/shared/analytics"
import { isTacticusLinkEnabled } from "@/shared/config"

import { linkPlatform } from "../model/link-platform"

// The dialog carries the game-file parser; load it on first open, not with the shell.
const LinkDialog = lazy(() =>
  import("./link-dialog").then((m) => ({ default: m.LinkDialog }))
)

/**
 * The top bar's Tacticus Planner Link button: signed-in players on Windows (Link and upload) or a
 * Mac (upload only), behind the Link flag.
 */
export function LinkButton({ isAuthenticated }: { isAuthenticated: boolean }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const { captureEvent } = useAnalyticsActions()
  const platform = linkPlatform()
  if (!isTacticusLinkEnabled || !isAuthenticated || !platform) {
    return null
  }
  return (
    <>
      <IconButton
        className="size-10"
        label={t("link.button")}
        onClick={() => {
          captureEvent({ type: "link_dialog_opened", platform })
          setOpen(true)
        }}
        variant="outline"
      >
        <MonitorDown />
      </IconButton>
      {open ? (
        <Suspense fallback={null}>
          <LinkDialog onOpenChange={setOpen} open platform={platform} />
        </Suspense>
      ) : null}
    </>
  )
}
