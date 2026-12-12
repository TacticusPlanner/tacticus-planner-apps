import { Suspense, lazy, useState } from "react"
import type { ComponentType } from "react"
import { Share2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"

import { isStaleBuildError, reportError } from "@/shared/lib"

import type { ShareRosterDialogProps } from "./share-roster-dialog"

// Loaded on first use, so the dialog stays out of the Collection bundle. A chunk that fails to load
// renders nothing (and is reported) rather than taking the page down.
const NoShareDialog: ComponentType<ShareRosterDialogProps> = () => null
const ShareRosterDialog = lazy<ComponentType<ShareRosterDialogProps>>(() =>
  import("./share-roster-dialog").then(
    (m) => ({ default: m.ShareRosterDialog }),
    (error: unknown) => {
      if (!isStaleBuildError(error)) reportError(error, "share dialog load")
      return { default: NoShareDialog }
    }
  )
)

/** The Find slot's Share roster button (spec: roster-share-link). Hidden until the roster has synced,
 *  since a link needs a synced roster to show. */
export function ShareRosterButton({
  rosterAvailable,
}: {
  rosterAvailable: boolean
}) {
  const { t } = useTranslation("common")
  const [open, setOpen] = useState(false)
  if (!rosterAvailable) return null
  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        variant="outline"
        data-testid="share-roster-button"
      >
        <Share2 data-icon="inline-start" />
        {t("myGame.collection.share.button")}
      </Button>
      {open ? (
        <Suspense fallback={null}>
          <ShareRosterDialog onOpenChange={setOpen} open />
        </Suspense>
      ) : null}
    </>
  )
}
