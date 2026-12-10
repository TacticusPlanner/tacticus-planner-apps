import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Clock,
  LogIn,
  PlusCircle,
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
import { MOBILE_NAV_SLOT_CLASS, MobileNavLabel } from "./mobile-nav-slot"

/** The bottom bar's Create goal button (today's bar only: the V2 bar leaves it to the Goals
 *  toolbar and the Menu's chips). */
export function MobileCreateGoalSlot({
  onCreateGoal,
}: {
  onCreateGoal: () => void
}) {
  const { t } = useTranslation()

  return (
    <Pressable
      aria-label={t("nav.createGoal")}
      className={cn(MOBILE_NAV_SLOT_CLASS, "font-semibold text-primary")}
      data-testid="mobile-create-goal-button"
      onClick={onCreateGoal}
    >
      <span className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md">
        <PlusCircle className="size-icon-md" aria-hidden="true" />
      </span>
      <MobileNavLabel>{t("nav.createGoal")}</MobileNavLabel>
    </Pressable>
  )
}

/** The bottom bar's Sync button: its status disc, the auto-sync countdown ring and the cooldown. */
export function MobileSyncSlot({
  label,
  onTap,
}: {
  /** The idle label; the V2 bar passes a shorter one for long locales. */
  label?: string
  onTap?: () => void
}) {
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
        MOBILE_NAV_SLOT_CLASS,
        "font-semibold disabled:cursor-not-allowed disabled:opacity-50"
      )}
      data-testid="mobile-sync-button"
      disabled={syncDisabled}
      onClick={() => {
        onTap?.()
        syncNow()
      }}
    >
      <span
        className={cn(
          "relative flex size-11 items-center justify-center rounded-full shadow-md",
          syncPresentation.className,
          // The countdown track: the unfilled part of the ring reads as a dimmed accent.
          autoSyncProgress && "bg-accent/30"
        )}
      >
        {autoSyncProgress ? (
          <AutoSyncFill fraction={autoSyncProgress.fraction} />
        ) : null}
        {isSyncing ? (
          <Spinner aria-hidden="true" className="relative size-icon-md" />
        ) : (
          <SyncIcon
            aria-hidden="true"
            className={cn(
              "relative size-icon-md",
              // A solid disc behind the icon keeps it legible over the dimmed, partly filled track.
              autoSyncProgress && "rounded-full bg-accent"
            )}
          />
        )}
        {status === "stale" ? (
          <span
            aria-hidden="true"
            className="absolute top-1 right-1 size-2 rounded-full bg-accent-foreground motion-safe:animate-pulse"
          />
        ) : null}
      </span>
      <MobileNavLabel>
        {cooldownMinutes === null
          ? (label ?? t("nav.sync"))
          : t("nav.syncCooldown", { minutes: cooldownMinutes })}
      </MobileNavLabel>
    </Pressable>
  )
}

/** A guest's centre action: goals and sync need an account, so the bar offers to create one (the
 *  header already carries Sign in). */
export function MobileGuestSignUpSlot({ onTap }: { onTap?: () => void }) {
  const { t } = useTranslation()
  const { disabled, signUp } = useSignInRedirect()

  return (
    <Pressable
      className={cn(
        MOBILE_NAV_SLOT_CLASS,
        "font-semibold text-primary disabled:cursor-not-allowed disabled:opacity-50"
      )}
      data-testid="mobile-sign-up-button"
      disabled={disabled}
      onClick={() => {
        onTap?.()
        signUp()
      }}
    >
      <span className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md">
        <UserPlus aria-hidden="true" className="size-icon-md" />
      </span>
      <MobileNavLabel>{t("auth.signUp")}</MobileNavLabel>
    </Pressable>
  )
}
