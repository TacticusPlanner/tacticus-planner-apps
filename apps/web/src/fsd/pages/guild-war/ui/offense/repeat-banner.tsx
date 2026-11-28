import { useTranslation } from "react-i18next"
import { Repeat, X } from "lucide-react"
import { IconButton } from "@workspace/ui/components/icon-button"

import type { GuildWarSeason } from "../../lib/season"
import type { GuildWarAttack } from "../../model/types"
import { useGuildWarNames } from "../../model/use-guild-war-names"

/** While Attack again waits for a team: where the attack goes and that its enemy carries over,
 *  with a button to stop. Nothing without an attack being repeated. */
export function RepeatBanner({
  attack,
  season,
  onCancel,
}: {
  attack: GuildWarAttack | null
  season: GuildWarSeason | undefined
  onCancel: () => void
}) {
  const { t } = useTranslation(["guildWar", "progression"])
  const { zoneName } = useGuildWarNames()
  if (!attack) return null
  return (
    <div
      className="flex items-center gap-3 rounded-lg border border-ring bg-info-bg p-3 text-sm"
      data-testid="guild-war-repeat-banner"
      role="status"
    >
      <Repeat aria-hidden="true" className="size-icon shrink-0" />
      <p className="min-w-0 flex-1">
        {t("guildWar:repeat.banner", {
          zone: zoneName(season, attack.zoneId),
          rarity: t(`progression:rarities.${attack.rarityCap}`),
        })}
      </p>
      <IconButton
        label={t("guildWar:repeat.cancel")}
        onClick={onCancel}
        size="icon-sm"
        variant="ghost"
      >
        <X />
      </IconButton>
    </div>
  )
}
