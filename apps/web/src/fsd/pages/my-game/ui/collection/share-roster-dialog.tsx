import { useId, useState } from "react"
import {
  Check,
  Copy,
  Link2Off,
  RefreshCw,
  Share2,
  TriangleAlert,
} from "lucide-react"
import { useTranslation } from "react-i18next"
import { Alert, AlertTitle } from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Spinner } from "@workspace/ui/components/spinner"
import { toast } from "@workspace/ui/lib/toast"

import {
  sharedRosterUrl,
  useDeleteShareLink,
  useReplaceShareLink,
  useShareLink,
} from "@/entities/account"
import { useAnalyticsActions } from "@/shared/analytics"
import { formatRelativeTime } from "@/shared/lib"
import {
  ConfirmationDialog,
  ErrorAlert,
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/shared/ui"

import { shareLinkFailure } from "../../model/shared-roster"

type CopyState = "idle" | "copied" | "failed"
type Confirming = "replace" | "turnOff" | null

/**
 * Share roster (spec: roster-share-link): makes a read-only link to the player's live roster, copies
 * or shares it, replaces it with a new one or turns it off. Replacing and turning off cannot be
 * undone (the old link stops working), so each asks first.
 */
export interface ShareRosterDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ShareRosterDialog({
  open,
  onOpenChange,
}: ShareRosterDialogProps) {
  const { t } = useTranslation("common")
  const link = useShareLink("Roster", open)
  const replace = useReplaceShareLink("Roster")
  const turnOff = useDeleteShareLink("Roster")
  const { captureEvent } = useAnalyticsActions()
  const [confirming, setConfirming] = useState<Confirming>(null)
  const pending = replace.isPending || turnOff.isPending
  // Sync first is a state that stays until the player syncs, so it stays in the dialog; any other
  // failed Create or Turn off is told once, in a toast.
  const notSynced =
    replace.error !== null && shareLinkFailure(replace.error) === "notSynced"
  const url = link.data ? sharedRosterUrl(link.data.token) : null

  const close = (next: boolean) => {
    if (!next && pending) return
    if (!next) {
      setConfirming(null)
      replace.reset()
      turnOff.reset()
    }
    onOpenChange(next)
  }

  const failed = (error: unknown) => {
    setConfirming(null)
    if (shareLinkFailure(error) !== "notSynced")
      toast.error(t("myGame.collection.share.failed"))
  }

  const create = () => {
    const replaced = link.data !== null && link.data !== undefined
    turnOff.reset()
    replace.mutate(undefined, {
      onSuccess: () => {
        setConfirming(null)
        captureEvent({ type: "roster_share_link_created", replaced })
      },
      onError: failed,
    })
  }

  const remove = () => {
    replace.reset()
    turnOff.mutate(undefined, {
      onSuccess: () => {
        setConfirming(null)
        captureEvent({ type: "roster_share_link_turned_off" })
        toast.success(t("myGame.collection.share.turnedOff"))
      },
      onError: failed,
    })
  }

  return (
    <>
      <ResponsiveDialog
        open={open}
        onOpenChange={close}
        width="narrow"
        data-testid="share-roster-dialog"
      >
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>
            {t("myGame.collection.share.dialogTitle")}
          </ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            {t("myGame.collection.share.dialogBody")}
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <ResponsiveDialogBody className="gap-4">
          {link.isPending ? (
            <Skeleton
              className="h-9 w-full motion-reduce:animate-none"
              data-testid="share-roster-loading"
            />
          ) : link.isError ? (
            <ErrorAlert
              retryLabel={t("myGame.collection.share.retry")}
              onRetry={() => void link.refetch()}
            >
              {t("myGame.collection.share.loadFailed")}
            </ErrorAlert>
          ) : url && link.data ? (
            <ShareLinkPanel
              key={link.data.token}
              url={url}
              createdAt={link.data.createdAt}
              pending={pending}
              onReplace={() => setConfirming("replace")}
              onTurnOff={() => setConfirming("turnOff")}
            />
          ) : null}
          {notSynced ? (
            <Alert variant="warning">
              <TriangleAlert aria-hidden />
              <AlertTitle>{t("myGame.collection.share.notSynced")}</AlertTitle>
            </Alert>
          ) : null}
        </ResponsiveDialogBody>
        <ResponsiveDialogFooter>
          {link.data ? (
            <Button onClick={() => close(false)} disabled={pending}>
              {t("myGame.collection.share.done")}
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                disabled={pending}
                onClick={() => close(false)}
              >
                {t("myGame.collection.share.close")}
              </Button>
              <Button
                disabled={pending || link.isPending || link.isError}
                onClick={create}
              >
                {replace.isPending ? <Spinner /> : null}
                {t("myGame.collection.share.create")}
              </Button>
            </>
          )}
        </ResponsiveDialogFooter>
      </ResponsiveDialog>
      <ConfirmationDialog
        open={confirming === "replace"}
        title={t("myGame.collection.share.replaceTitle")}
        description={t("myGame.collection.share.replaceBody")}
        confirmLabel={t("myGame.collection.share.replace")}
        cancelLabel={t("myGame.collection.share.cancel")}
        pending={replace.isPending}
        onConfirm={create}
        onCancel={() => setConfirming(null)}
      />
      <ConfirmationDialog
        open={confirming === "turnOff"}
        title={t("myGame.collection.share.turnOffTitle")}
        description={t("myGame.collection.share.turnOffBody")}
        confirmLabel={t("myGame.collection.share.turnOff")}
        cancelLabel={t("myGame.collection.share.cancel")}
        pending={turnOff.isPending}
        onConfirm={remove}
        onCancel={() => setConfirming(null)}
      />
    </>
  )
}

/** The link itself: copy or share it, when it was made, and the two steps that end it. A new token
 *  remounts this panel (keyed by the link), so "Copied" never sticks to a link that was not copied. */
function ShareLinkPanel({
  url,
  createdAt,
  pending,
  onReplace,
  onTurnOff,
}: {
  url: string
  createdAt: string
  pending: boolean
  onReplace: () => void
  onTurnOff: () => void
}) {
  const { t, i18n } = useTranslation("common")
  const linkId = useId()
  const { captureEvent } = useAnalyticsActions()
  const [copyState, setCopyState] = useState<CopyState>("idle")
  const canNativeShare = typeof navigator.share === "function"

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopyState("copied")
      captureEvent({ type: "roster_share_link_copied", method: "copy" })
    } catch {
      setCopyState("failed")
    }
  }

  const share = async () => {
    try {
      await navigator.share({ url })
      captureEvent({ type: "roster_share_link_copied", method: "share" })
    } catch {
      // Dismissing the share sheet rejects too; nothing to tell the player.
    }
  }

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={linkId}>{t("myGame.collection.share.linkLabel")}</Label>
        <div className="flex gap-2">
          <Input
            id={linkId}
            className="font-mono text-xs"
            readOnly
            value={url}
            onFocus={(event) => event.target.select()}
          />
          <Button variant="outline" onClick={() => void copy()}>
            {copyState === "copied" ? (
              <Check aria-hidden />
            ) : (
              <Copy aria-hidden />
            )}
            {copyState === "copied"
              ? t("myGame.collection.share.copied")
              : t("myGame.collection.share.copy")}
          </Button>
        </div>
        {copyState === "failed" ? (
          <p className="text-sm text-destructive" role="alert">
            {t("myGame.collection.share.copyFailed")}
          </p>
        ) : null}
        <p
          className="text-xs text-muted-foreground"
          data-testid="share-roster-created"
        >
          {t("myGame.collection.share.createdAt", {
            time: formatRelativeTime(Date.parse(createdAt), i18n.language),
          })}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {canNativeShare ? (
          <Button variant="outline" onClick={() => void share()}>
            <Share2 aria-hidden />
            {t("myGame.collection.share.nativeShare")}
          </Button>
        ) : null}
        <Button variant="ghost" disabled={pending} onClick={onReplace}>
          <RefreshCw aria-hidden />
          {t("myGame.collection.share.replace")}
        </Button>
        <Button
          variant="ghost"
          className="text-destructive"
          disabled={pending}
          onClick={onTurnOff}
        >
          <Link2Off aria-hidden />
          {t("myGame.collection.share.turnOff")}
        </Button>
      </div>
    </>
  )
}
