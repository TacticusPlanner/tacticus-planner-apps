import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Clock,
  LogIn,
  RefreshCw,
  UserPlus,
} from "lucide-react"
import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"
import { Spinner } from "@workspace/ui/components/spinner"
import { Pressable } from "@workspace/ui/components/pressable"

import {
  AutoSyncFill,
  usePlayerDataSyncStatus,
} from "@/features/player-data-sync"
import { useSignInRedirect } from "@/shared/auth"

/** Where the floating action sits: at the right, just above the floating bar. */
const MOBILE_FAB_CLASS =
  "fixed right-4 bottom-[calc(var(--mobile-nav-height)+1.5rem)] z-40 rounded-full shadow-lg shadow-black/40"

/**
 * The phone's floating Sync button, above the bar at the right: its status disc, the auto-sync
 * countdown ring and, while a sync is cooling down, the minutes left. Its accessible name carries
 * the status and the next automatic sync.
 */
export function MobileSyncFab({ onTap }: { onTap?: () => void }) {
  const { t } = useTranslation()
  const {
    autoSyncProgress,
    cooldownMinutes,
    errorText,
    isSyncing,
    nextAutoSyncText,
    requiresReauth,
    status,
    statusText,
    syncDisabled,
    syncNow,
  } = usePlayerDataSyncStatus()
  const syncPresentation = {
    idle: {
      Icon: CircleDashed,
      className: "bg-muted text-muted-foreground",
    },
    syncing: {
      Icon: RefreshCw,
      className: "bg-accent text-accent-foreground",
    },
    ready: {
      Icon: CheckCircle2,
      className: "bg-accent text-accent-foreground",
    },
    stale: {
      Icon: Clock,
      className: "bg-accent text-accent-foreground",
    },
    error: {
      Icon: requiresReauth ? LogIn : AlertTriangle,
      className: "bg-destructive text-destructive-foreground",
    },
  }[status]
  const syncStatusText = requiresReauth ? statusText : (errorText ?? statusText)
  const syncLabel = `${t("nav.syncWithTacticus")} — ${nextAutoSyncText ? `${syncStatusText} · ${nextAutoSyncText}` : syncStatusText}`
  const SyncIcon = syncPresentation.Icon

  return (
    <Pressable
      aria-label={syncLabel}
      className={cn(
        MOBILE_FAB_CLASS,
        "flex size-15 items-center justify-center disabled:cursor-not-allowed disabled:opacity-60",
        syncPresentation.className,
        // The countdown track: the unfilled part of the ring reads as a dimmed accent.
        autoSyncProgress && "bg-accent/30"
      )}
      data-slot="mobile-sync-fab"
      data-testid="mobile-sync-button"
      disabled={syncDisabled}
      onClick={() => {
        onTap?.()
        syncNow()
      }}
    >
      {autoSyncProgress ? (
        <AutoSyncFill fraction={autoSyncProgress.fraction} />
      ) : null}
      {isSyncing ? (
        <Spinner aria-hidden="true" className="relative size-icon-md" />
      ) : cooldownMinutes === null ? (
        <SyncIcon
          aria-hidden="true"
          className={cn(
            "relative size-icon-md",
            // A solid disc behind the icon keeps it legible over the dimmed, partly filled track.
            autoSyncProgress && "size-12 rounded-full bg-accent p-3"
          )}
        />
      ) : (
        <span
          aria-hidden="true"
          className="relative flex size-12 items-center justify-center rounded-full bg-accent text-xs font-semibold tabular-nums"
          data-testid="mobile-sync-cooldown"
        >
          {t("nav.syncCooldown", { minutes: cooldownMinutes })}
        </span>
      )}
      {status === "stale" ? (
        <span
          aria-hidden="true"
          className="absolute top-1.5 right-1.5 size-2 rounded-full bg-accent-foreground motion-safe:animate-pulse"
        />
      ) : null}
    </Pressable>
  )
}

/** A guest's floating action, where the Sync button sits for a signed-in player: syncing and goals
 *  need an account, so it offers to create one (the header carries Sign in). */
export function MobileSignUpFab({ onTap }: { onTap?: () => void }) {
  const { t } = useTranslation()
  const { disabled, signUp } = useSignInRedirect()

  return (
    <Pressable
      aria-label={t("auth.signUp")}
      className={cn(
        MOBILE_FAB_CLASS,
        "flex size-15 items-center justify-center bg-primary text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60"
      )}
      data-slot="mobile-sync-fab"
      data-testid="mobile-sign-up-button"
      disabled={disabled}
      onClick={() => {
        onTap?.()
        signUp()
      }}
    >
      <UserPlus aria-hidden="true" className="size-icon-md" />
    </Pressable>
  )
}
