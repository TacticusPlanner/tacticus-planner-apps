import { Suspense, lazy, useState } from "react"
import { FileDown } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"

// Loaded on first use, so the export model stays out of the Collection bundle.
const ExportDataDialog = lazy(() =>
  import("@/widgets/data-export").then((m) => ({
    default: m.ExportDataDialog,
  }))
)

/** The Find slot's Export button: opens Export data with only Collection ticked (spec:
 *  player-collection), leaving the account menu's remembered choice alone. */
export function CollectionExportButton() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        data-testid="collection-export"
        onClick={() => setOpen(true)}
        variant="outline"
      >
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
