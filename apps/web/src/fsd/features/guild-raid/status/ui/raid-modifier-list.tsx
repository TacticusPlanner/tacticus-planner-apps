import { useTranslation } from "react-i18next"
import { Badge } from "@workspace/ui/components/badge"

import { useModifierText } from "@/entities/raid-boss"

import type { GuildRaidModifierView } from "../model/guild-raid-status-view-model"

/** One of a prime's modifiers: what it does to the boss, whether it is active and the HP it activates at. */
export function RaidModifierRow({
  modifier,
}: {
  modifier: GuildRaidModifierView
}) {
  const { t } = useTranslation("dailies")
  const modifierText = useModifierText()

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2 border-t py-2 first:border-t-0 first:pt-0"
      data-testid="guild-raid-modifier"
    >
      <span className="text-sm">{modifierText(modifier.effect)}</span>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        {modifier.activation.kind === "known" ? (
          <>
            <Badge variant={modifier.activation.active ? "default" : "outline"}>
              {modifier.activation.active
                ? t("guildRaids.status.modifierActive")
                : t("guildRaids.status.modifierPending")}
            </Badge>
            <span>
              {t("guildRaids.status.modifierThreshold", {
                hp: modifier.activation.remainingHp,
              })}
            </span>
          </>
        ) : (
          <>
            <Badge variant="outline">
              {t("guildRaids.status.modifierUnknown")}
            </Badge>
            <span>{t("guildRaids.status.modifierThresholdUnavailable")}</span>
          </>
        )}
      </div>
    </div>
  )
}

/** Every modifier of a prime, in the order damage activates them. */
export function RaidModifierList({
  modifiers,
}: {
  modifiers: readonly GuildRaidModifierView[]
}) {
  return (
    <div className="flex flex-col gap-2">
      {modifiers.map((modifier, index) => (
        <RaidModifierRow
          key={`${modifier.modifierId}-${index}`}
          modifier={modifier}
        />
      ))}
    </div>
  )
}
