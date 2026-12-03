import { useId, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { Label } from "@workspace/ui/components/label"
import { Switch } from "@workspace/ui/components/switch"

import {
  PageHeaderSettings,
  PageSettingsButton,
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/shared/ui"

/**
 * The Guild Raid pages' Settings button in the page header (ui-style-guide rules 1 and 3): a dialog with the
 * device-saved display preferences. Today that is Highlight me, which a player turns off before sharing a
 * screenshot.
 */
export function PerformanceSettings({
  highlightMe,
  onHighlightMeChange,
}: {
  highlightMe: boolean
  onHighlightMeChange: (on: boolean) => void
}) {
  const { t } = useTranslation("guildPerformance")
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const switchId = useId()
  const hintId = useId()
  return (
    <PageHeaderSettings>
      <PageSettingsButton
        onClick={() => setOpen(true)}
        ref={buttonRef}
        testId="gp-settings"
      />
      <ResponsiveDialog
        data-testid="gp-settings-dialog"
        width="narrow"
        // Opened from state, so focus goes back to the Settings button by hand.
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          buttonRef.current?.focus()
        }}
        onOpenChange={setOpen}
        open={open}
      >
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>{t("settings.title")}</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            {t("settings.description")}
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <ResponsiveDialogBody>
          <div className="flex items-center justify-between gap-3 rounded-xl border p-3">
            <div className="flex flex-col gap-0.5">
              <Label htmlFor={switchId}>{t("settings.highlightMe")}</Label>
              <p className="text-xs text-muted-foreground" id={hintId}>
                {t("settings.highlightMeHint")}
              </p>
            </div>
            <Switch
              aria-describedby={hintId}
              checked={highlightMe}
              id={switchId}
              onCheckedChange={onHighlightMeChange}
            />
          </div>
        </ResponsiveDialogBody>
      </ResponsiveDialog>
    </PageHeaderSettings>
  )
}
