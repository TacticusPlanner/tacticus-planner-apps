import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { Alert, AlertDescription } from "@workspace/ui/components/alert"

import { canConfirmWithKey, confirmedLeaderNames } from "@/entities/guild"
import type { RegisteredGuild } from "@/entities/guild"

type Props = { guild: RegisteredGuild }

const SETTINGS_PATH = "/guild/settings/general"

/**
 * Where the caller's own claim stands, and for a confirmed leader how many claims wait (spec:
 * guild-member-management). A waiting or rejected caller is told who can confirm them and where; a waiting Leader
 * or Co-Leader also that a working Guild API key confirms them, and with no confirmed leader yet a Member how the
 * first one gets confirmed. A confirmed caller with nothing waiting sees nothing.
 */
export function GuildClaimNotice({ guild }: Props) {
  const { t, i18n } = useTranslation()
  const names = confirmedLeaderNames(guild, i18n.language)

  if (guild.callerClaimState === "pending") {
    return <PendingClaimNotice guild={guild} names={names} />
  }

  if (guild.callerClaimState === "rejected") {
    return (
      <Alert data-testid="guild-claim-rejected" variant="destructive">
        <AlertDescription>
          {names
            ? t("guild.claim.rejectedAskLeaders", { names })
            : t("guild.claim.rejected")}
        </AlertDescription>
      </Alert>
    )
  }

  if (guild.canManageMembers && guild.pendingClaimCount > 0) {
    return (
      <Alert data-testid="guild-claims-waiting">
        <AlertDescription className="flex flex-wrap items-center gap-x-2">
          <span>
            {t("guild.claim.waiting", { count: guild.pendingClaimCount })}
          </span>
          <Link className="font-medium underline" to={SETTINGS_PATH}>
            {t("guild.claim.review")}
          </Link>
        </AlertDescription>
      </Alert>
    )
  }

  return null
}

/** A waiting caller: who confirms them, and for a Leader or Co-Leader that a working key does too. */
function PendingClaimNotice({
  guild,
  names,
}: {
  guild: RegisteredGuild
  names: string | null
}) {
  const { t } = useTranslation()
  const isLeader = canConfirmWithKey(guild)
  return (
    <Alert data-testid="guild-claim-pending">
      <AlertDescription className="flex flex-col gap-1">
        <span>{t("guild.claim.pending")}</span>
        {names ? (
          <span data-testid="guild-claim-ask-leaders">
            {t("guild.claim.askLeaders", { names })}
          </span>
        ) : null}
        {isLeader ? (
          <span data-testid="guild-claim-confirm-with-key">
            {names
              ? t("guild.claim.orConfirmWithKey")
              : t("guild.claim.noConfirmedLeader")}{" "}
            <Link className="font-medium underline" to={SETTINGS_PATH}>
              {t("guild.claim.openSettings")}
            </Link>
          </span>
        ) : null}
        {!names && !isLeader ? (
          <span>{t("guild.claim.noConfirmedLeaderMember")}</span>
        ) : null}
        {isLeader ? null : <span>{t("guild.claim.pendingMember")}</span>}
      </AlertDescription>
    </Alert>
  )
}
