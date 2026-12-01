import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { Alert, AlertDescription } from "@workspace/ui/components/alert"

import type { RegisteredGuild } from "@/entities/guild"

type Props = { guild: RegisteredGuild }

/**
 * Where the caller's own claim stands, and for a confirmed leader how many claims wait (spec:
 * guild-member-management). A confirmed caller with nothing waiting sees nothing.
 */
export function GuildClaimNotice({ guild }: Props) {
  const { t } = useTranslation()

  if (guild.callerClaimState === "pending") {
    const isLeader =
      guild.callerRole === "Leader" || guild.callerRole === "CoLeader"
    return (
      <Alert data-testid="guild-claim-pending">
        <AlertDescription className="flex flex-col gap-1">
          <span>{t("guild.claim.pending")}</span>
          <span>
            {isLeader
              ? t("guild.claim.pendingLeader")
              : t("guild.claim.pendingMember")}
          </span>
        </AlertDescription>
      </Alert>
    )
  }

  if (guild.callerClaimState === "rejected") {
    return (
      <Alert data-testid="guild-claim-rejected" variant="destructive">
        <AlertDescription>{t("guild.claim.rejected")}</AlertDescription>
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
          <Link className="font-medium underline" to="/guild/settings/general">
            {t("guild.claim.review")}
          </Link>
        </AlertDescription>
      </Alert>
    )
  }

  return null
}
