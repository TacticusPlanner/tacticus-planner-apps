import { useRef } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"
import { Spinner } from "@workspace/ui/components/spinner"

import { linkSyncQueries } from "@/entities/player-data-override"
import { formatRelativeTime, readyData } from "@/shared/lib"
import { usePlayerChunk } from "@/shared/local-data"
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/shared/ui"

import { LINK_DOWNLOAD_URL } from "../model/link-client"
import type { LinkSectionOutcome } from "../model/link-sync"
import { useLinkSync } from "../model/use-link-sync"
import type { LinkSyncPhase } from "../model/use-link-sync"

const playerName = (chunk: { name: string } | null) => chunk?.name ?? null

/**
 * Tacticus Planner Link (spec: link-sync): sync Incursion, campaign and Onslaught progress from the
 * game's file on this PC. Nothing calls localhost until the player clicks Sync.
 */
export function LinkDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  if (!open) return null
  return <LinkDialogContent onOpenChange={onOpenChange} />
}

function LinkDialogContent({
  onOpenChange,
}: {
  onOpenChange: (open: boolean) => void
}) {
  const { t, i18n } = useTranslation()
  const syncedPlayerName =
    readyData(usePlayerChunk("player-details", playerName)) ?? null
  const link = useLinkSync(syncedPlayerName)
  const lastSync = useQuery(linkSyncQueries.current()).data
  const uploadRef = useRef<HTMLInputElement>(null)
  const working = link.state.phase === "working"
  const lastSyncAgo = formatRelativeTime(
    lastSync ? Date.parse(lastSync.syncedAt) : null,
    i18n.language
  )

  return (
    <ResponsiveDialog
      data-testid="link-dialog"
      onOpenChange={(next) => {
        if (!next && working) return
        onOpenChange(next)
      }}
      open
      width="narrow"
    >
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>{t("link.title")}</ResponsiveDialogTitle>
        <ResponsiveDialogDescription>
          {t("link.description")}
        </ResponsiveDialogDescription>
      </ResponsiveDialogHeader>
      <ResponsiveDialogBody className="flex flex-col gap-4">
        <LinkPhaseContent state={link.state} />
        {lastSyncAgo && link.state.phase === "idle" ? (
          <p
            className="text-sm text-muted-foreground"
            data-testid="link-last-sync"
          >
            {t("link.lastSync", { when: lastSyncAgo })}
          </p>
        ) : null}
        <input
          accept=".json,application/json"
          className="sr-only"
          data-testid="link-upload-input"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ""
            if (file) void link.syncFromUpload(file)
          }}
          ref={uploadRef}
          tabIndex={-1}
          type="file"
        />
      </ResponsiveDialogBody>
      <ResponsiveDialogFooter>
        {link.state.phase === "confirmAccount" ? (
          <>
            <Button onClick={link.reset} variant="outline">
              {t("link.cancel")}
            </Button>
            <Button
              data-testid="link-confirm-account"
              onClick={() => void link.confirmAccount()}
            >
              {t("link.syncAnyway")}
            </Button>
          </>
        ) : (
          <>
            <Button
              data-testid="link-upload"
              disabled={working}
              onClick={() => uploadRef.current?.click()}
              variant="outline"
            >
              {t("link.upload")}
            </Button>
            <Button
              aria-busy={working || undefined}
              data-testid="link-sync"
              disabled={working}
              onClick={() => void link.syncFromLink()}
            >
              {working ? <Spinner /> : null}
              {t("link.sync")}
            </Button>
          </>
        )}
      </ResponsiveDialogFooter>
    </ResponsiveDialog>
  )
}

function LinkPhaseContent({ state }: { state: LinkSyncPhase }) {
  const { t } = useTranslation()
  switch (state.phase) {
    case "idle":
    case "working":
      return <p className="text-sm">{t("link.what")}</p>
    case "notRunning":
      return (
        <Alert data-testid="link-not-running">
          <AlertDescription className="flex flex-col gap-2">
            <span>{t("link.notRunning.title")}</span>
            <a
              className="underline underline-offset-4"
              href={LINK_DOWNLOAD_URL}
              rel="noreferrer"
              target="_blank"
            >
              {t("link.notRunning.download")}
            </a>
            <span>{t("link.notRunning.reallow")}</span>
            {/* The game folder path is one long word: let it break anywhere. */}
            <span className="wrap-anywhere">{t("link.notRunning.upload")}</span>
          </AlertDescription>
        </Alert>
      )
    case "noGameFile":
      return (
        <Alert data-testid="link-no-game-file">
          <AlertDescription>{t("link.noGameFile")}</AlertDescription>
        </Alert>
      )
    case "badFile":
      return (
        <Alert data-testid="link-bad-file" variant="destructive">
          <AlertDescription>{t("link.badFile")}</AlertDescription>
        </Alert>
      )
    case "failed":
      return (
        <Alert data-testid="link-failed" variant="destructive">
          <AlertDescription>{t("link.failed")}</AlertDescription>
        </Alert>
      )
    case "confirmAccount":
      return (
        <Alert data-testid="link-other-account">
          <AlertDescription>
            {t("link.otherAccount", {
              fileName: state.filePlayerName,
              syncedName: state.syncedPlayerName,
            })}
          </AlertDescription>
        </Alert>
      )
    case "done":
      return <LinkSummary outcomes={state.outcomes} />
  }
}

function LinkSummary({ outcomes }: { outcomes: LinkSectionOutcome[] }) {
  const { t } = useTranslation()
  return (
    <ul className="flex flex-col gap-2 text-sm" data-testid="link-summary">
      {outcomes.map((outcome) => (
        <li
          className="flex flex-col"
          data-testid={`link-summary-${outcome.section}`}
          key={outcome.section}
        >
          <span className="font-medium">
            {t(`link.sections.${outcome.section}`)}
          </span>
          <span className="text-muted-foreground">
            {outcome.kind === "updated"
              ? t("link.outcome.updated", { count: outcome.written })
              : t(`link.outcome.${outcome.kind}`)}
          </span>
        </li>
      ))}
    </ul>
  )
}
