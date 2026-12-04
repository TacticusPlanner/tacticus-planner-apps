import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { Checkbox } from "@workspace/ui/components/checkbox"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@workspace/ui/components/field"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Spinner } from "@workspace/ui/components/spinner"

import { formatRelativeTime } from "@/shared/lib"
import {
  LocalReadFailure,
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  SegmentedControl,
} from "@/shared/ui"

import { exportSections, toggleSection } from "../model/export-sections"
import type { ExportFormat, ExportSection } from "../model/export-sections"
import { useExportDialog } from "../model/use-export-dialog"
import type { ExportSource } from "../model/use-export-dialog"
import { useSectionCountText } from "../model/use-section-count-text"

/**
 * Export data (spec: data-export): tick sections, then download them as one file. A centered
 * dialog at or above 768px and a full-screen sheet below. It reads its data only while open.
 */
export function ExportDataDialog({
  open,
  onOpenChange,
  initialSections,
  source = "accountMenu",
  onConnectTacticus,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Start with these sections ticked and remember nothing (the Collection shortcut). */
  initialSections?: readonly ExportSection[]
  source?: ExportSource
  /** Opens Account settings to connect Tacticus; the roster note links to it when given. */
  onConnectTacticus?: () => void
}) {
  if (!open) return null
  return (
    <ExportDataDialogContent
      initialSections={initialSections}
      onConnectTacticus={onConnectTacticus}
      onOpenChange={onOpenChange}
      source={source}
    />
  )
}

function ExportDataDialogContent({
  onOpenChange,
  initialSections,
  source,
  onConnectTacticus,
}: {
  onOpenChange: (open: boolean) => void
  initialSections?: readonly ExportSection[]
  source: ExportSource
  onConnectTacticus?: () => void
}) {
  const { t, i18n } = useTranslation()
  const dialog = useExportDialog({
    initialSections,
    source,
    onExported: () => onOpenChange(false),
  })
  const countText = useSectionCountText(dialog.counts)
  const sectionLabel = (section: ExportSection) =>
    t(`dataExport.sections.${section}`)
  // While a file is being built and saved the dialog stays open, so a closed dialog never finishes
  // an export (or closes one opened again since).
  const close = (next: boolean) => {
    if (!next && dialog.exporting) return
    onOpenChange(next)
  }
  const syncedAgo = formatRelativeTime(
    dialog.rosterSyncedAt ? Date.parse(dialog.rosterSyncedAt) : null,
    i18n.language
  )

  return (
    <ResponsiveDialog
      data-testid="export-data-dialog"
      onOpenChange={close}
      open
      width="narrow"
    >
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>{t("dataExport.title")}</ResponsiveDialogTitle>
        <ResponsiveDialogDescription>
          {t("dataExport.description")}
        </ResponsiveDialogDescription>
      </ResponsiveDialogHeader>
      <ResponsiveDialogBody className="flex flex-col gap-6">
        <FieldSet>
          <FieldLegend variant="label">
            {t("dataExport.sectionsLabel")}
          </FieldLegend>
          {dialog.rosterSynced ? (
            syncedAgo ? (
              <FieldDescription data-testid="export-roster-synced">
                {t("dataExport.rosterSynced", { when: syncedAgo })}
              </FieldDescription>
            ) : null
          ) : (
            <FieldDescription data-testid="export-roster-missing">
              {t("dataExport.rosterMissing")}{" "}
              {onConnectTacticus ? (
                <Button
                  className="h-auto min-h-8 p-0"
                  onClick={onConnectTacticus}
                  variant="link"
                >
                  {t("dataExport.connectTacticus")}
                </Button>
              ) : null}
            </FieldDescription>
          )}
          <FieldGroup className="gap-3">
            {exportSections.map((section) => {
              const available = dialog.isAvailable(section)
              const id = `export-section-${section}`
              const description = available
                ? countText(section, dialog.status[section])
                : t("dataExport.needsRoster")
              return (
                <Field key={section} orientation="horizontal">
                  <Checkbox
                    checked={available && dialog.sections.includes(section)}
                    disabled={!available}
                    id={id}
                    onCheckedChange={(checked) =>
                      dialog.setSections(
                        toggleSection(
                          dialog.sections,
                          section,
                          checked === true
                        )
                      )
                    }
                  />
                  <FieldContent>
                    <FieldLabel htmlFor={id}>
                      {sectionLabel(section)}
                    </FieldLabel>
                    {description === null ? (
                      <Skeleton
                        className="h-4 w-32"
                        data-testid={`${id}-loading`}
                      />
                    ) : (
                      <FieldDescription>{description}</FieldDescription>
                    )}
                  </FieldContent>
                </Field>
              )
            })}
          </FieldGroup>
        </FieldSet>
        <div className="flex flex-col gap-2">
          <SegmentedControl<ExportFormat>
            label={t("dataExport.formatLabel")}
            onValueChange={dialog.setFormat}
            options={[
              { value: "json", label: t("dataExport.formats.json") },
              { value: "csv", label: t("dataExport.formats.csv") },
            ]}
            testId="export-format"
            value={dialog.format}
          />
          {/* With nothing ticked there is no file to describe. */}
          {dialog.ticked.length > 0 ? (
            <p
              className="text-sm text-muted-foreground"
              data-testid="export-hint"
            >
              {dialog.format === "json"
                ? t("dataExport.hint.json")
                : dialog.csvTableCount === 1
                  ? t("dataExport.hint.csvOne")
                  : t("dataExport.hint.csvZip", {
                      count: dialog.csvTableCount,
                    })}
            </p>
          ) : null}
        </div>
        {dialog.errors.length > 0 ? (
          <LocalReadFailure retry={dialog.retry} />
        ) : null}
      </ResponsiveDialogBody>
      <ResponsiveDialogFooter>
        <Button
          disabled={dialog.exporting}
          onClick={() => close(false)}
          variant="outline"
        >
          {t("dataExport.cancel")}
        </Button>
        <Button
          aria-busy={dialog.loading || undefined}
          disabled={!dialog.canExport}
          onClick={() => {
            void dialog.exportData()
          }}
        >
          {dialog.loading ? <Spinner /> : null}
          {t("dataExport.export")}
        </Button>
      </ResponsiveDialogFooter>
    </ResponsiveDialog>
  )
}
