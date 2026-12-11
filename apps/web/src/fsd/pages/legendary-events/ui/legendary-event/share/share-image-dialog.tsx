import { useId, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { Copy, Download, Share2 } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Switch } from "@workspace/ui/components/switch"
import { Spinner } from "@workspace/ui/components/spinner"

import type { LegendaryEvent } from "@/entities/legendary-event"
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/shared/ui"

import type { ProgressGridViewModel } from "../../../model/legendary-event/legendary-event-page.view-model"
import { useShareImage } from "../../../model/legendary-event/share/use-share-image"
import { useShareImageExport } from "../../../model/legendary-event/share/use-share-image-export"
import type { TeamsViewModel } from "../teams/teams-section"
import { ShareImageCard } from "./share-image-card"
import type { ShareImageParts } from "./share-image-card"

export interface ShareImageSource {
  event: LegendaryEvent
  /** The event's display name. */
  name: string
  progressGrid: ProgressGridViewModel
  teams: Pick<TeamsViewModel, "state" | "run" | "estimates">
}

/**
 * The event page's Share image dialog (spec: legendary-event-share-image), opened from the event's
 * More actions menu: a preview of the share image with switches for its progress and teams, then
 * Share (where the browser's share sheet takes image files), Copy image (where the clipboard takes
 * images) and Download. It reads its data only while open.
 */
export function ShareImageDialog({
  event,
  name,
  progressGrid,
  teams,
  onClose,
  onCloseAutoFocus,
}: ShareImageSource & {
  onClose: () => void
  /** Where focus goes on close, when the control that opened it is gone (a menu item). */
  onCloseAutoFocus?: (event: Event) => void
}) {
  const { t } = useTranslation("legendaryEvents")
  const share = useShareImage({ event, progressGrid, teams })
  // What the player switched off; a part shows while it has data and is not switched off.
  const [hidden, setHidden] = useState<Partial<ShareImageParts>>({})
  const parts = useMemo(
    (): ShareImageParts => ({
      progress: share.hasProgress && hidden.progress !== true,
      teams: share.hasTeams && hidden.teams !== true,
    }),
    [share.hasProgress, share.hasTeams, hidden]
  )
  const shown = useMemo(() => ({ share, parts }), [share, parts])
  const {
    setCard,
    busy,
    pending,
    canShare,
    canCopy,
    share: shareImage,
    copy,
    download,
  } = useShareImageExport(`${event.id}-legendary-event.png`, shown)
  const progressId = useId()
  const teamsId = useId()
  const toggle = (part: keyof ShareImageParts, checked: boolean) => {
    setHidden((current) => ({ ...current, [part]: !checked }))
  }
  const nothingShown = !parts.progress && !parts.teams
  return (
    <ResponsiveDialog
      data-testid="share-image-dialog"
      onCloseAutoFocus={onCloseAutoFocus}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      open
      width="wide"
    >
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>{t("share.title")}</ResponsiveDialogTitle>
        <ResponsiveDialogDescription>
          {t("share.description")}
        </ResponsiveDialogDescription>
      </ResponsiveDialogHeader>
      <ResponsiveDialogBody className="gap-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <label
            className="flex min-h-10 items-center gap-2 text-sm"
            htmlFor={progressId}
          >
            <Switch
              checked={parts.progress}
              disabled={!share.hasProgress}
              id={progressId}
              onCheckedChange={(checked) => toggle("progress", checked)}
            />
            {t("share.progress")}
          </label>
          <label
            className="flex min-h-10 items-center gap-2 text-sm"
            htmlFor={teamsId}
          >
            <Switch
              checked={parts.teams}
              disabled={!share.hasTeams}
              id={teamsId}
              onCheckedChange={(checked) => toggle("teams", checked)}
            />
            {t("share.teams")}
          </label>
        </div>
        <ShareImageCard
          event={event}
          name={name}
          parts={parts}
          ref={setCard}
          share={share}
        />
      </ResponsiveDialogBody>
      <ResponsiveDialogFooter>
        {canCopy ? (
          <Button
            disabled={busy || nothingShown}
            onClick={copy}
            variant="outline"
          >
            {pending === "copy" ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <Copy data-icon="inline-start" />
            )}
            {t("share.copy")}
          </Button>
        ) : null}
        <Button
          disabled={busy || nothingShown}
          onClick={download}
          variant={canShare ? "outline" : "default"}
        >
          {pending === "download" ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <Download data-icon="inline-start" />
          )}
          {t("share.download")}
        </Button>
        {canShare ? (
          <Button disabled={busy || nothingShown} onClick={shareImage}>
            {pending === "share" ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <Share2 data-icon="inline-start" />
            )}
            {t("share.share")}
          </Button>
        ) : null}
      </ResponsiveDialogFooter>
    </ResponsiveDialog>
  )
}
