import { useTranslation } from "react-i18next"

import { formatRelativeTime } from "@/shared/lib"
import type {
  GuildRaidFreshness,
  GuildRaidKeyIssue,
} from "@/entities/guild-raid-status"

import { GuildRaidRefreshButton } from "./guild-raid-refresh-button"

export function GuildRaidFreshnessFooter({
  freshness,
  observedAtMs,
  lastGuildSyncSucceededAtMs,
  refresh,
  isRefreshing,
  hasRefreshError,
  keyIssue,
}: {
  freshness: GuildRaidFreshness
  observedAtMs: number
  lastGuildSyncSucceededAtMs: number
  refresh: () => void
  isRefreshing: boolean
  hasRefreshError: boolean
  keyIssue: GuildRaidKeyIssue | null
}) {
  const { t, i18n } = useTranslation("dailies")
  const observed = formatRelativeTime(observedAtMs, i18n.language)
  const guildSynced = formatRelativeTime(
    lastGuildSyncSucceededAtMs,
    i18n.language
  )

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
      <div className="flex flex-col gap-0.5">
        {observed ? (
          <span data-testid="guild-raid-observed-at">
            {t("guildRaids.status.observedLabel", { time: observed })}
          </span>
        ) : null}
        {guildSynced ? (
          <span data-testid="guild-raid-guild-synced-at">
            {t("guildRaids.status.guildSyncedLabel", { time: guildSynced })}
          </span>
        ) : null}
        {freshness === "stale" ? (
          <span data-testid="guild-raid-stale-warning">
            {t("guildRaids.status.staleWarning")}
          </span>
        ) : null}
        {hasRefreshError || keyIssue ? (
          <span data-testid="guild-raid-refresh-error">
            {t(
              keyIssue === "rejected"
                ? "guildRaids.status.keyRejected"
                : keyIssue === "ownerNotInGuild"
                  ? "guildRaids.status.keyOwnerNotInGuild"
                  : "guildRaids.status.refreshFailed"
            )}
          </span>
        ) : null}
      </div>
      <GuildRaidRefreshButton refresh={refresh} isRefreshing={isRefreshing} />
    </div>
  )
}
