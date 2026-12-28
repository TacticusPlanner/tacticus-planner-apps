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
  GAME_FOLDER_PATHS,
  LINK_DOWNLOAD_URL,
  TACTICUS_PC_DOWNLOAD_URL,
} from "../model/link-client"
import type { LinkCheck } from "../model/link-client"
import { isGameFileStale } from "../model/link-file-age"
import { isNewerLinkVersion } from "../model/link-version"
import type { LinkPlatform } from "../model/link-platform"
import type { LinkSectionOutcome } from "../model/link-sync"
import { useLatestLinkVersion } from "../model/use-latest-link-version"
import { useLinkCheck } from "../model/use-link-check"
import { useLinkSync } from "../model/use-link-sync"
import type { LinkSyncPhase } from "../model/use-link-sync"

const playerName = (chunk: { name: string } | null) => chunk?.name ?? null

const linkClassName = "underline underline-offset-4"

/**
 * Tacticus Planner Link (spec: link-sync): sync Incursion, campaign and Onslaught progress from the
 * game's file on this PC. Opening the dialog checks Link's status; only Sync reads the file. On a
 * Mac, where Link doesn't run, the dialog only offers the upload and never calls localhost.
 */
export function LinkDialog({
  open,
  onOpenChange,
  platform = "windows",
  onCloseAutoFocus,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  platform?: LinkPlatform
  /** Where focus goes on close, for a dialog opened from state rather than a trigger. */
  onCloseAutoFocus?: (event: Event) => void
}) {
  if (!open) return null
  return (
    <LinkDialogContent
      onCloseAutoFocus={onCloseAutoFocus}
      onOpenChange={onOpenChange}
      platform={platform}
    />
  )
}

function LinkDialogContent({
  onOpenChange,
  platform,
  onCloseAutoFocus,
}: {
  onOpenChange: (open: boolean) => void
  platform: LinkPlatform
  onCloseAutoFocus?: (event: Event) => void
}) {
  const { t, i18n } = useTranslation()
  const uploadOnly = platform === "mac"
  const syncedPlayerName =
    readyData(usePlayerChunk("player-details", playerName)) ?? null
  const link = useLinkSync(syncedPlayerName)
  const check = useLinkCheck(!uploadOnly)
  const lastSync = useQuery(linkSyncQueries.current()).data
  const uploadRef = useRef<HTMLInputElement>(null)
  const [showUploadHelp, setShowUploadHelp] = useState(false)
  const nowMs = useNow(60_000)
  // While a sync runs the dialog still shows what the open-time check found.
  const beforeResult =
    link.state.phase === "idle" || link.state.phase === "working"
  const lastSyncAgo = formatRelativeTime(
    lastSync ? Date.parse(lastSync.syncedAt) : null,
    i18n.language,
    nowMs
  )

  return (
    // The dialog closes at any time; a sync that is still running finishes on its own.
    <ResponsiveDialog
      onCloseAutoFocus={onCloseAutoFocus}
      data-testid="link-dialog"
      onOpenChange={onOpenChange}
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
        {showUploadHelp || (uploadOnly && beforeResult) ? (
          <UploadHelp platform={platform} />
        ) : (
          <>
            {beforeResult ? (
              <LinkIntro check={check} />
            ) : (
              <LinkPhaseContent state={link.state} />
            )}
            {lastSyncAgo && beforeResult ? (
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
        {uploadOnly ? (
          <UploadOnlyActions
            link={link}
            onChooseFile={() => uploadRef.current?.click()}
          />
        ) : (
          <LinkDialogActions
            check={check}
            link={link}
            onBack={() => setShowUploadHelp(false)}
            onChooseFile={() => uploadRef.current?.click()}
            onShowUploadHelp={() => setShowUploadHelp(true)}
            showUploadHelp={showUploadHelp}
          />
        )}
      </ResponsiveDialogFooter>
    </ResponsiveDialog>
  )
}

type LinkCheckQuery = ReturnType<typeof useLinkCheck>

/** Before a sync: what the player needs, and what the open-time check found. */
function LinkIntro({ check }: { check: LinkCheckQuery }) {
  const { t } = useTranslation()
  return (
    <>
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

/** A Mac has no Link: the footer only picks a file, and asks before another account's file. */
function UploadOnlyActions({
  link,
  onChooseFile,
}: {
  link: ReturnType<typeof useLinkSync>
  onChooseFile: () => void
}) {
  const { t } = useTranslation()
  const working = link.state.phase === "working"
  if (link.state.phase === "confirmAccount") {
    return (
      <>
        <Button onClick={link.reset} variant="outline">
          {t("link.cancel")}
        </Button>
        <Button onClick={() => void link.confirmAccount()}>
          {t("link.syncAnyway")}
        </Button>
      </>
    )
  }
  return (
    <Button
      aria-busy={working || undefined}
      disabled={working}
      onClick={onChooseFile}
    >
      {working ? <Spinner /> : null}
      {t("link.uploadHelp.choose")}
    </Button>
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
        <Button onClick={() => void link.confirmAccount()}>
          {t("link.syncAnyway")}
        </Button>
      </>
    )
  }
  if (showUploadHelp) {
    return (
      <>
        <Button onClick={onBack} variant="outline">
          {t("link.back")}
        </Button>
        <Button onClick={onChooseFile}>{t("link.uploadHelp.choose")}</Button>
      </>
    )
  }
  // Before a sync, a Link that is missing or has no game file turns Sync into "Check again".
  const offerCheckAgain =
    idle && !check.isPending && check.data?.status !== "ready"
  return (
    <>
      {/* A secondary action: ghost, at the left on desktop (ui-style-guide footer rule). */}
      <Button
        className="md:mr-auto"
        disabled={working}
        onClick={onShowUploadHelp}
        variant="ghost"
      >
        {t("link.upload")}
      </Button>
      {offerCheckAgain ? (
        <Button
          aria-busy={check.isFetching || undefined}
          disabled={check.isFetching}
          onClick={() => void check.refetch()}
        >
          {check.isFetching ? <Spinner /> : null}
          {t("link.checkAgain")}
        </Button>
      ) : (
        <Button
          aria-busy={working || undefined}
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
  const latest = useLatestLinkVersion(check?.status === "ready").data ?? null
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
      {latest && isNewerLinkVersion(latest, check.linkVersion) ? (
        <LinkUpdate version={latest} />
      ) : null}
    </div>
  )
}

/** A newer Link is out: the installer updates it in place. */
function LinkUpdate({ version }: { version: string }) {
  const { t } = useTranslation()
  return (
    <p className="ps-6 text-muted-foreground" data-testid="link-update">
      {t("link.update.available", { version })}{" "}
      <a
        className={linkClassName}
        href={LINK_DOWNLOAD_URL}
        rel="noreferrer"
        target="_blank"
      >
        {t("link.update.download")}
      </a>
    </p>
  )
}

function NotRunning() {
  const { t } = useTranslation()
  return (
    <Alert data-testid="link-not-running" variant="warning">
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
    <Alert data-testid="link-no-game-file" variant="warning">
      <AlertDescription>{t("link.noGameFile")}</AlertDescription>
    </Alert>
  )
}

const PLATFORM_NAMES: Record<LinkPlatform, string> = {
  windows: "Windows",
  mac: "Mac",
}

/**
 * Shown before the file picker: where the game keeps the file on Windows and on a Mac, the
 * player's own first, each with its path to copy and how to paste it into the file picker.
 */
function UploadHelp({ platform }: { platform: LinkPlatform }) {
  const { t } = useTranslation()
  const platforms: LinkPlatform[] =
    platform === "mac" ? ["mac", "windows"] : ["windows", "mac"]
  return (
    <div className="flex flex-col gap-3 text-sm" data-testid="link-upload-help">
      <p>
        {platform === "mac"
          ? t("link.uploadHelp.macIntro")
          : t("link.uploadHelp.intro")}
      </p>
      <ol className="flex list-decimal flex-col gap-3 ps-5">
        <li>
          <div className="flex flex-col gap-3">
            <span>{t("link.uploadHelp.step1")}</span>
            {platforms.map((item) => (
              <GameFolderPath key={item} platform={item} />
            ))}
          </div>
        </li>
        <li>{t("link.uploadHelp.step2")}</li>
      </ol>
    </div>
  )
}

function GameFolderPath({ platform }: { platform: LinkPlatform }) {
  const { t } = useTranslation()
  const path = GAME_FOLDER_PATHS[platform]
  const name = PLATFORM_NAMES[platform]
  const copyPath = async () => {
    try {
      await navigator.clipboard.writeText(path)
      toast.success(t("link.uploadHelp.copied"))
    } catch {
      toast.error(t("link.uploadHelp.copyFailed"))
    }
  }
  return (
    <div
      className="flex flex-col gap-1.5"
      data-testid={`link-path-${platform}`}
    >
      <span className="font-medium">{name}</span>
      <span className="flex items-start gap-2">
        {/* The game folder path is one long word: let it break anywhere. */}
        <code className="min-w-0 flex-1 rounded-md bg-muted px-2 py-1.5 font-mono text-xs wrap-anywhere">
          {path}
        </code>
        <Button
          aria-label={t("link.uploadHelp.copyFor", { platform: name })}
          onClick={() => void copyPath()}
          size="sm"
          variant="outline"
        >
          <Copy />
          {t("link.uploadHelp.copy")}
        </Button>
      </span>
      <span className="text-muted-foreground">
        {t(`link.uploadHelp.hint.${platform}`)}
      </span>
    </div>
  )
}

function LinkPhaseContent({ state }: { state: LinkSyncPhase }) {
  const { t } = useTranslation()
  switch (state.phase) {
    case "idle":
    case "working":
      // The dialog shows the intro in these phases.
      return null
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
        <Alert data-testid="link-other-account" variant="warning">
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
