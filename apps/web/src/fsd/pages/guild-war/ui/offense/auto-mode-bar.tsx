import { useTranslation } from "react-i18next"
import { RefreshCw } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Label } from "@workspace/ui/components/label"
import { Spinner } from "@workspace/ui/components/spinner"
import { Switch } from "@workspace/ui/components/switch"

import { LazyLinkDialog } from "@/features/player-data-sync"
import type { LinkAutoSyncStatus } from "@/features/player-data-sync"
import { formatRelativeTime, useNow } from "@/shared/lib"

import { isStaleGameFile } from "../../model/offense-mode"
import type { OffenseMode } from "../../model/offense-mode"
import type { GuildWar } from "../../model/types"
import type { useOffenseAuto } from "../../model/use-offense-auto"

const STATUS_TEXT = {
  notRunning: "auto.notRunning",
  noGameFile: "auto.noGameFile",
  otherAccount: "auto.otherAccount",
  badFile: "auto.failed",
  failed: "auto.failed",
} as const satisfies Partial<Record<LinkAutoSyncStatus, string>>

const statusText = (status: LinkAutoSyncStatus) =>
  status in STATUS_TEXT
    ? STATUS_TEXT[status as keyof typeof STATUS_TEXT]
    : undefined

/** "Synced 5 minutes ago", with the game file's age when it is stale. */
function SyncedLine({
  syncedAt,
  fileWrittenAt,
}: {
  syncedAt: string | null
  fileWrittenAt: string | undefined
}) {
  const { t, i18n } = useTranslation("guildWar")
  const nowMs = useNow(60_000)
  const synced = formatRelativeTime(
    syncedAt ? Date.parse(syncedAt) : null,
    i18n.language,
    nowMs
  )
  const written = formatRelativeTime(
    fileWrittenAt ? Date.parse(fileWrittenAt) : null,
    i18n.language,
    nowMs
  )
  return (
    <>
      {synced ? <span>{t("auto.synced", { when: synced })}</span> : null}
      {written && isStaleGameFile(fileWrittenAt, nowMs) ? (
        <span
          className="text-warning-foreground"
          data-testid="guild-war-auto-stale"
        >
          {t("auto.stale", { when: written })}
        </span>
      ) : null}
    </>
  )
}

/**
 * Offense's Auto / Manual switch (spec: guild-war-offense), on a Windows PC with Link: Auto syncs
 * the war from the game file on open, on coming back to the tab and on Sync now. While Link or the
 * file is missing the page works as Manual and says so; the saved choice stays Auto.
 */
function AutoModeBar({
  mode,
  onModeChange,
  status,
  syncedAt,
  fileWrittenAt,
  onSyncNow,
}: {
  mode: OffenseMode
  onModeChange: (mode: OffenseMode) => void
  status: LinkAutoSyncStatus
  syncedAt: string | null
  fileWrittenAt: string | undefined
  onSyncNow: () => void
}) {
  const { t } = useTranslation("guildWar")
  const auto = mode === "auto"
  const text = statusText(status)
  return (
    <div
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-card px-4 py-3 text-sm"
      data-testid="guild-war-auto-mode"
    >
      <div className="flex items-center gap-2">
        <Switch
          aria-describedby="guild-war-auto-description"
          checked={auto}
          id="guild-war-auto"
          onCheckedChange={(checked) =>
            onModeChange(checked ? "auto" : "manual")
          }
        />
        <Label className="font-medium" htmlFor="guild-war-auto">
          {t("auto.label")}
        </Label>
        <span className="text-muted-foreground" id="guild-war-auto-description">
          {t("auto.description")}
        </span>
      </div>
      {auto ? (
        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground"
          data-testid="guild-war-auto-status"
          role="status"
        >
          {status === "syncing" ? (
            <span className="flex items-center gap-1.5">
              <Spinner aria-hidden="true" />
              {t("auto.syncing")}
            </span>
          ) : null}
          {text ? <span>{t(text)}</span> : null}
          {status !== "syncing" && !text ? (
            <SyncedLine fileWrittenAt={fileWrittenAt} syncedAt={syncedAt} />
          ) : null}
          <Button
            disabled={status === "syncing"}
            onClick={onSyncNow}
            size="sm"
            variant="outline"
          >
            <RefreshCw data-icon="inline-start" />
            {t("auto.syncNow")}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

/** On a device without Link, a war synced on the PC: when, and that it is read-only here. */
function SyncedReadOnlyNote({ syncedAt }: { syncedAt: string }) {
  const { t, i18n } = useTranslation("guildWar")
  const nowMs = useNow(60_000)
  const when = formatRelativeTime(Date.parse(syncedAt), i18n.language, nowMs)
  return (
    <p
      className="text-sm text-muted-foreground"
      data-testid="guild-war-synced-note"
    >
      {t("auto.readOnly", { when: when ?? "" })}
    </p>
  )
}

/** Auto mode's controls above Offense's toolbar: the switch and sync state on a PC with Link, the
 *  read-only note elsewhere for a synced war, and the Link dialog that turning Auto on opens. */
export function OffenseAutoControls({
  auto,
  war,
}: {
  auto: ReturnType<typeof useOffenseAuto>
  war: GuildWar | null
}) {
  return (
    <>
      {auto.linkAvailable ? (
        <AutoModeBar
          fileWrittenAt={auto.warMap?.fileWrittenAt}
          mode={auto.mode}
          onModeChange={auto.changeMode}
          onSyncNow={() => void auto.sync.syncNow()}
          status={auto.sync.status}
          syncedAt={war?.sync?.syncedAt ?? null}
        />
      ) : null}
      {!auto.linkAvailable && auto.view.auto && war?.sync ? (
        <SyncedReadOnlyNote syncedAt={war.sync.syncedAt} />
      ) : null}
      <LazyLinkDialog
        onOpenChange={auto.setLinkDialogOpen}
        open={auto.linkDialogOpen}
      />
    </>
  )
}
