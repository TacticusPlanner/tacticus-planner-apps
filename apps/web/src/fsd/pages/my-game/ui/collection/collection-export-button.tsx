import { Suspense, lazy, useState } from "react"
import { FileDown } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"

import { isStaleBuildError, reportError } from "@/shared/lib"

// Loaded on first use, so the export model stays out of the Collection bundle. A chunk that fails
// to load renders nothing (and is reported) rather than taking the page down; a stale build
// reloads through the `vite:preloadError` listener.
function NoExportDialog() {
  return null
}
const ExportDataDialog = lazy(() =>
  import("@/widgets/data-export").then(
    (m) => ({ default: m.ExportDataDialog }),
    (error: unknown) => {
      if (!isStaleBuildError(error)) reportError(error, "export dialog load")
      return { default: NoExportDialog }
    }
  )
)

/** The Find slot's Export collection button: opens Export data with only Collection ticked (spec:
 *  player-collection), leaving the account menu's remembered choice alone. Hidden until the roster
 *  has synced, since there is no Collection to export before that. */
export function CollectionExportButton({
  rosterAvailable,
}: {
  rosterAvailable: boolean
}) {
  const { t } = useTranslation("common")
  const [open, setOpen] = useState(false)
  if (!rosterAvailable) return null
  return (
    <>
      <Button onClick={() => setOpen(true)} variant="outline">
        <FileDown data-icon="inline-start" />
        {t("dataExport.collectionButton")}
      </Button>
      {open ? (
        <Suspense fallback={null}>
          <ExportDataDialog
            initialSections={["collection"]}
            onOpenChange={setOpen}
            open
            source="collection"
          />
        </Suspense>
      ) : null}
    </>
  )
}
