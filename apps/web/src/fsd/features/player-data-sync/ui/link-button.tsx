import { lazy, Suspense, useState } from "react"
import { MonitorDown } from "lucide-react"
import { useTranslation } from "react-i18next"
import { IconButton } from "@workspace/ui/components/icon-button"

import { isTacticusLinkEnabled } from "@/shared/config"
import { isWindowsPlatform } from "@/shared/lib"

// The dialog carries the game-file parser; load it on first open, not with the shell.
const LinkDialog = lazy(() =>
  import("./link-dialog").then((m) => ({ default: m.LinkDialog }))
)

/** The top bar's Tacticus Planner Link button: signed-in players on Windows, behind the Link flag. */
export function LinkButton({ isAuthenticated }: { isAuthenticated: boolean }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  if (!isTacticusLinkEnabled || !isAuthenticated || !isWindowsPlatform()) {
    return null
  }
  return (
    <>
      <IconButton
        className="size-10"
        data-testid="link-button"
        label={t("link.button")}
        onClick={() => setOpen(true)}
        variant="outline"
      >
        <MonitorDown />
      </IconButton>
      {open ? (
        <Suspense fallback={null}>
          <LinkDialog onOpenChange={setOpen} open />
        </Suspense>
      ) : null}
    </>
  )
}
