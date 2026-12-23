import { useTranslation } from "react-i18next"
import { Link } from "react-router"

import type { LiveReadiness } from "./readiness-as-of"

/** Opens the player's own choice to share their readiness; nothing while the read has no row of theirs. */
export function ReadinessShareLink({ live }: { live: LiveReadiness }) {
  const { t } = useTranslation("guildPerformance")
  const own = live.rows.find((row) => row.player.isCaller)
  if (!own) return null
  return (
    <Link
      className="text-sm font-medium text-primary underline-offset-2 hover:underline pointer-coarse:py-3"
      data-testid="readiness-hide"
      to="/guild/settings/personal"
    >
      {own.state === "NotShared" ? t("readiness.share") : t("readiness.hide")}
    </Link>
  )
}
