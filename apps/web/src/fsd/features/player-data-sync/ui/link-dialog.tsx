import { useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { CircleCheck, Copy } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"
import { Spinner } from "@workspace/ui/components/spinner"
import { toast } from "@workspace/ui/lib/toast"

import { linkSyncQueries } from "@/entities/player-data-override"
import { formatRelativeTime, readyData, useNow } from "@/shared/lib"
import { usePlayerChunk } from "@/shared/local-data"
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/shared/ui"

import {
  GAME_FOLDER_PATH,
  LINK_DOWNLOAD_URL,
  TACTICUS_PC_DOWNLOAD_URL,
} from "../model/link-client"
import type { LinkCheck } from "../model/link-client"
import { isGameFileStale } from "../model/link-file-age"
import type { LinkSectionOutcome } from "../model/link-sync"
import { useLinkCheck } from "../model/use-link-check"
import { useLinkSync } from "../model/use-link-sync"
import type { LinkSyncPhase } from "../model/use-link-sync"

const playerName = (chunk: { name: string } | null) => chunk?.name ?? null

const linkClassName = "underline underline-offset-4"

/**
 * Tacticus Planner Link (spec: link-sync): sync Incursion, campaign and Onslaught progress from the
 * game's file on this PC. Opening the dialog checks Link's status; only Sync reads the file.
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
  const check = useLinkCheck()
  const lastSync = useQuery(linkSyncQueries.current()).data
  const uploadRef = useRef<HTMLInputElement>(null)
  const [showUploadHelp, setShowUploadHelp] = useState(false)
  const working = link.state.phase === "working"
  const idle = link.state.phase === "idle"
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
        {showUploadHelp ? (
          <UploadHelp />
        ) : (
          <>
            {idle ? (
              <LinkIntro check={check} />
            ) : (
              <LinkPhaseContent state={link.state} />
            )}
            {lastSyncAgo && idle ? (
              <p
                className="text-sm text-muted-foreground"
                data-testid="link-last-sync"
              >
                {t("link.lastSync", { when: lastSyncAgo })}
              </p>
            ) : null}
          </>
        )}
        <input
          accept=".json,application/json"
          className="sr-only"
          data-testid="link-upload-input"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ""
            if (!file) return
            setShowUploadHelp(false)
            void link.syncFromUpload(file)
          }}
          ref={uploadRef}
          tabIndex={-1}
          type="file"
        />
      </ResponsiveDialogBody>
      <ResponsiveDialogFooter>
        <LinkDialogActions
          check={check}
          link={link}
          onBack={() => setShowUploadHelp(false)}
          onChooseFile={() => uploadRef.current?.click()}
          onShowUploadHelp={() => setShowUploadHelp(true)}
          showUploadHelp={showUploadHelp}
        />
      </ResponsiveDialogFooter>
    </ResponsiveDialog>
  )
}

type LinkCheckQuery = ReturnType<typeof useLinkCheck>

/** Before a sync: what Link reads, what the player needs, and what the open-time check found. */
function LinkIntro({ check }: { check: LinkCheckQuery }) {
  const { t } = useTranslation()
  return (
    <>
      <p className="text-sm">{t("link.what")}</p>
      <p className="text-sm" data-testid="link-requirements">
        {t("link.requirements")}{" "}
        <a
          className={linkClassName}
          data-testid="link-get-game"
          href={TACTICUS_PC_DOWNLOAD_URL}
          rel="noreferrer"
          target="_blank"
        >
          {t("link.getGame")}
        </a>
      </p>
      <LinkCheckStatus
        check={check.data}
        failed={check.isError}
        pending={check.isPending}
      />
    </>
  )
}

function LinkDialogActions({
  link,
  check,
  showUploadHelp,
  onShowUploadHelp,
  onBack,
  onChooseFile,
}: {
  link: ReturnType<typeof useLinkSync>
  check: LinkCheckQuery
  showUploadHelp: boolean
  onShowUploadHelp: () => void
  onBack: () => void
  onChooseFile: () => void
}) {
  const { t } = useTranslation()
  const working = link.state.phase === "working"
  const idle = link.state.phase === "idle"
  if (link.state.phase === "confirmAccount") {
    return (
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
    )
  }
  if (showUploadHelp) {
    return (
      <>
        <Button data-testid="link-back" onClick={onBack} variant="outline">
          {t("link.back")}
        </Button>
        <Button data-testid="link-choose-file" onClick={onChooseFile}>
          {t("link.uploadHelp.choose")}
        </Button>
      </>
    )
  }
  // Before a sync, a Link that is missing or has no game file turns Sync into "Check again".
  const offerCheckAgain =
    idle && !check.isPending && check.data?.status !== "ready"
  return (
    <>
      <Button
        data-testid="link-upload"
        disabled={working}
        onClick={onShowUploadHelp}
        variant="outline"
      >
        {t("link.upload")}
      </Button>
      {offerCheckAgain ? (
        <Button
          aria-busy={check.isFetching || undefined}
          data-testid="link-check-again"
          disabled={check.isFetching}
          onClick={() => void check.refetch()}
        >
          {check.isFetching ? <Spinner /> : null}
          {t("link.checkAgain")}
        </Button>
      ) : (
        <Button
          aria-busy={working || undefined}
          data-testid="link-sync"
          disabled={working || (idle && check.isPending)}
          onClick={() => void link.syncFromLink()}
        >
          {working ? <Spinner /> : null}
          {t("link.sync")}
        </Button>
      )}
    </>
  )
}

/** What the open-time check found: Link and the game file, or what is missing. */
function LinkCheckStatus({
  check,
  pending,
  failed,
}: {
  check: LinkCheck | undefined
  pending: boolean
  failed: boolean
}) {
  const { t, i18n } = useTranslation()
  const nowMs = useNow(60_000)
  if (pending) {
    return (
      <p
        className="flex items-center gap-2 text-sm text-muted-foreground"
        data-testid="link-checking"
      >
        <Spinner />
        {t("link.checking")}
      </p>
    )
  }
  if (failed || !check || check.status === "notRunning") return <NotRunning />
  if (check.status === "noGameFile") return <NoGameFile />
  const when = formatRelativeTime(
    check.fileWrittenAt ? Date.parse(check.fileWrittenAt) : null,
    i18n.language,
    nowMs
  )
  return (
    <div className="flex flex-col gap-1 text-sm" data-testid="link-connected">
      <p className="flex items-start gap-2">
        <CircleCheck
          aria-hidden="true"
          className="mt-0.5 size-icon shrink-0 text-success-foreground"
        />
        {when
          ? t("link.connected", { version: check.linkVersion, when })
          : t("link.connectedNoTime", { version: check.linkVersion })}
      </p>
      {isGameFileStale(check.fileWrittenAt, nowMs) ? (
        <p className="ps-6 text-muted-foreground" data-testid="link-stale">
          {t("link.staleFile")}
        </p>
      ) : null}
    </div>
  )
}

function NotRunning() {
  const { t } = useTranslation()
  return (
    <Alert data-testid="link-not-running">
      <AlertDescription className="flex flex-col gap-2">
        <span>{t("link.notRunning.title")}</span>
        <a
          className={linkClassName}
          href={LINK_DOWNLOAD_URL}
          rel="noreferrer"
          target="_blank"
        >
          {t("link.notRunning.download")}
        </a>
        <span>{t("link.notRunning.reallow")}</span>
        <span>{t("link.notRunning.upload")}</span>
      </AlertDescription>
    </Alert>
  )
}

function NoGameFile() {
  const { t } = useTranslation()
  return (
    <Alert data-testid="link-no-game-file">
      <AlertDescription>{t("link.noGameFile")}</AlertDescription>
    </Alert>
  )
}

/** Shown before the file picker: where the game keeps the file, with the path to paste. */
function UploadHelp() {
  const { t } = useTranslation()
  const copyPath = async () => {
    try {
      await navigator.clipboard.writeText(GAME_FOLDER_PATH)
      toast.success(t("link.uploadHelp.copied"))
    } catch {
      toast.error(t("link.uploadHelp.copyFailed"))
    }
  }
  return (
    <div className="flex flex-col gap-3 text-sm" data-testid="link-upload-help">
      <p>{t("link.uploadHelp.intro")}</p>
      <ol className="flex list-decimal flex-col gap-3 ps-5">
        <li>
          <div className="flex flex-col gap-2">
            <span>{t("link.uploadHelp.step1")}</span>
            <span className="flex items-start gap-2">
              {/* The game folder path is one long word: let it break anywhere. */}
              <code className="min-w-0 flex-1 rounded-md bg-muted px-2 py-1.5 font-mono text-xs wrap-anywhere">
                {GAME_FOLDER_PATH}
              </code>
              <Button
                data-testid="link-copy-path"
                onClick={() => void copyPath()}
                size="sm"
                variant="outline"
              >
                <Copy />
                {t("link.uploadHelp.copy")}
              </Button>
            </span>
          </div>
        </li>
        <li>{t("link.uploadHelp.step2")}</li>
      </ol>
    </div>
  )
}

function LinkPhaseContent({ state }: { state: LinkSyncPhase }) {
  const { t } = useTranslation()
  switch (state.phase) {
    case "idle":
    case "working":
      return <p className="text-sm">{t("link.what")}</p>
    case "notRunning":
      return <NotRunning />
    case "noGameFile":
      return <NoGameFile />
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
