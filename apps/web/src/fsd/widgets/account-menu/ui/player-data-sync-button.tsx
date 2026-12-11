import { useEffect } from "react"
import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Clock,
  LogIn,
  RefreshCw,
} from "lucide-react"
import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"
import { Spinner } from "@workspace/ui/components/spinner"

import { isMacPlatform } from "@/shared/lib"
import { NavRailItem, NavTooltipBody } from "@/shared/ui"

import {
  AutoSyncFill,
  usePlayerDataSyncStatus,
} from "@/features/player-data-sync"
import type { PlayerDataStatus } from "@/shared/player-data-status"

const statusIcons: Record<PlayerDataStatus, typeof CheckCircle2> = {
  idle: CircleDashed,
  syncing: RefreshCw,
  ready: CheckCircle2,
  stale: Clock,
  error: AlertTriangle,
}

// Tints the rail item's indicator pill by status, like the old sidebar row.
const statusClasses: Record<PlayerDataStatus, string> = {
  idle: "",
  syncing: "bg-accent/10 text-accent group-hover/rail:bg-accent/15",
  ready: "bg-accent/10 text-accent group-hover/rail:bg-accent/15",
  stale:
    "bg-accent/15 text-accent-foreground ring-1 ring-inset ring-accent/40 group-hover/rail:bg-accent/25",
  error:
    "bg-destructive/10 text-destructive ring-1 ring-inset ring-destructive/25 group-hover/rail:bg-destructive/15",
}

/**
 * The desktop rail's single "Sync with Tacticus" control — combines what used to be a separate action
 * button and a read-only status badge into one clickable element, per feedback that splitting an
 * action and its own status across two places was confusing. The icon reflects the current status
 * (mirroring the old badge's icon-per-status mapping) and spins while a sync is in flight; the button
 * disables itself for the same duration so a click can't queue a second overlapping sync; the tooltip
 * carries the same status text (plus progress and any error) the old badge showed.
 */
export function PlayerDataSyncButton() {
  const { t } = useTranslation()
  const {
    autoSyncProgress,
    errorText,
    isSyncing,
    nextAutoSyncText,
    requiresReauth,
    status,
    statusText,
    syncDisabled,
    syncNow,
  } = usePlayerDataSyncStatus()
  const Icon =
    status === "error" && requiresReauth ? LogIn : statusIcons[status]
  // A raw MSAL/network error message isn't actionable for the user — once it's a sign-in issue, the
  // friendly statusText ("Sign-in expired…") replaces it instead of surfacing errorText verbatim.
  const syncStatusText = requiresReauth ? statusText : (errorText ?? statusText)
  const statusLine = nextAutoSyncText
    ? `${syncStatusText} · ${nextAutoSyncText}`
    : syncStatusText
  const mac = isMacPlatform()
  const shortcutHint = mac ? "⌘⇧S" : "Ctrl+Shift+S"

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === "s"
      ) {
        event.preventDefault()
        if (!isSyncing) syncNow()
      }
    }

    window.addEventListener("keydown", handleKeyDown)

    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [isSyncing, syncNow])

  return (
    <NavRailItem
      aria-keyshortcuts={mac ? "Meta+Shift+S" : "Control+Shift+S"}
      aria-label={`${t("nav.syncWithTacticus")}, ${statusLine}`}
      badge={
        status === "stale" ? (
          <span
            aria-hidden="true"
            className="absolute top-0.5 right-0.5 size-2 rounded-full bg-accent motion-safe:animate-pulse"
          />
        ) : null
      }
      data-testid="player-data-sync-button"
      disabled={syncDisabled}
      icon={
        <span
          className={cn(
            "relative flex shrink-0 items-center justify-center",
            // The countdown badge: a dimmed accent track the fill sweeps over towards the next auto sync.
            autoSyncProgress && "size-7 rounded-full bg-accent/30"
          )}
        >
          {autoSyncProgress ? (
            <AutoSyncFill fraction={autoSyncProgress.fraction} />
          ) : null}
          {isSyncing ? (
            <Spinner aria-hidden="true" className="relative" />
          ) : (
            <Icon
              aria-hidden="true"
              className={cn(
                "relative",
                // A solid disc behind the icon keeps it legible over the partly filled track.
                autoSyncProgress &&
                  "rounded-full bg-accent text-accent-foreground"
              )}
            />
          )}
        </span>
      }
      indicatorClassName={statusClasses[status]}
      label={t("nav.sync")}
      onClick={syncNow}
      shape="circle"
      tooltip={
        <NavTooltipBody
          description={statusLine}
          shortcut={shortcutHint}
          title={t("nav.syncWithTacticus")}
        />
      }
    />
  )
}
