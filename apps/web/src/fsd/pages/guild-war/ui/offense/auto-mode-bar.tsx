import type { RefObject } from "react"
import { useTranslation } from "react-i18next"
import { RefreshCw } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Label } from "@workspace/ui/components/label"
import { Spinner } from "@workspace/ui/components/spinner"
import { Switch } from "@workspace/ui/components/switch"

import { LazyLinkDialog } from "@/features/player-data-sync"
import type { LinkAutoSyncStatus } from "@/features/player-data-sync"
import { formatRelativeTime, useNow } from "@/shared/lib"

import { isStaleGameFile, lastSyncedAt } from "../../model/offense-mode"
import type { GuildWar } from "../../model/types"
import type { useOffenseAuto } from "../../model/use-offense-auto"

const STATUS_TEXT = {
  notRunning: "auto.notRunning",
  noGameFile: "auto.noGameFile",
  noLiveWar: "auto.noLiveWar",
  warUnreadable: "auto.warUnreadable",
  otherAccount: "auto.otherAccount",
  badFile: "auto.failed",
  failed: "auto.failed",
} as const satisfies Partial<Record<LinkAutoSyncStatus, string>>

const statusText = (status: LinkAutoSyncStatus) =>
  status in STATUS_TEXT
    ? STATUS_TEXT[status as keyof typeof STATUS_TEXT]
    : undefined

type OffenseAuto = ReturnType<typeof useOffenseAuto>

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
 * Offense's Auto switch (spec: guild-war-offense), in the toolbar on a Windows PC with Link. Turning
 * it on opens the Link dialog, which hands focus back to the switch when it closes.
 */
export function AutoSwitch({
  auto,
  switchRef,
}: {
  auto: OffenseAuto
  switchRef: RefObject<HTMLButtonElement | null>
}) {
  const { t } = useTranslation("guildWar")
  if (!auto.linkAvailable) return null
  return (
    <div className="flex items-center gap-2" data-testid="guild-war-auto-mode">
      <Switch
        aria-describedby="guild-war-auto-description"
        checked={auto.mode === "auto"}
        id="guild-war-auto"
        onCheckedChange={(checked) =>
          auto.changeMode(checked ? "auto" : "manual")
        }
        ref={switchRef}
      />
      <Label className="font-medium" htmlFor="guild-war-auto">
        {t("auto.label")}
      </Label>
      <span className="sr-only" id="guild-war-auto-description">
        {t("auto.description")}
      </span>
    </div>
  )
}

/**
 * Auto's state in one muted line under the toolbar: why the page works by hand (Link or the file is
 * missing, the war can't be read) or when the war last synced, and Sync now, whose icon turns into a
 * spinner while a sync runs. The last result stays in place during a sync; only a result is
 * announced, not the minute-by-minute time.
 */
function AutoStatusLine({
  auto,
  war,
}: {
  auto: OffenseAuto
  war: GuildWar | null
}) {
  const { t } = useTranslation("guildWar")
  const { status, syncing, checkedAt, syncNow } = auto.sync
  const text = statusText(status)
  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground"
      data-testid="guild-war-auto-status"
    >
      <span role="status">{text ? t(text) : null}</span>
      {text ? null : (
        <SyncedLine
          fileWrittenAt={auto.warMap?.fileWrittenAt}
          syncedAt={lastSyncedAt(war, checkedAt)}
        />
      )}
      <Button
        disabled={syncing}
        onClick={() => void syncNow()}
        variant="outline"
      >
        {syncing ? (
          <Spinner data-icon="inline-start" />
        ) : (
          <RefreshCw data-icon="inline-start" />
        )}
        {t("auto.syncNow")}
      </Button>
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

/** Auto mode's line under Offense's toolbar: the sync state while Auto is on (PC with Link), the
 *  read-only note elsewhere for a synced war, and the Link dialog that turning Auto on opens. */
export function OffenseAutoStatus({
  auto,
  war,
  switchRef,
}: {
  auto: OffenseAuto
  war: GuildWar | null
  switchRef: RefObject<HTMLButtonElement | null>
}) {
  return (
    <>
      {auto.linkAvailable && auto.mode === "auto" ? (
        <AutoStatusLine auto={auto} war={war} />
      ) : null}
      {!auto.linkAvailable && auto.view.auto && war?.sync ? (
        <SyncedReadOnlyNote syncedAt={war.sync.syncedAt} />
      ) : null}
      <LazyLinkDialog
        // Opened from state, so focus goes back to the Auto switch by hand.
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          switchRef.current?.focus()
        }}
        onOpenChange={auto.setLinkDialogOpen}
        open={auto.linkDialogOpen}
      />
    </>
  )
}
