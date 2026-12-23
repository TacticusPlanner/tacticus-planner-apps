import { ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Pressable } from "@workspace/ui/components/pressable"

import { RaidBossPortrait } from "@/entities/raid-boss"
import {
  countActivatedModifiers,
  nextModifierToActivate,
  RaidHpBar,
  RaidModifierList,
  RaidModifierRow,
} from "@/features/guild-raid/status"
import type { GuildRaidPrimeView } from "@/features/guild-raid/status"
import { DetailsOverlay } from "@/shared/ui"

function ModifiersSection({ prime }: { prime: GuildRaidPrimeView }) {
  const { t } = useTranslation("dailies")
  const { modifiers } = prime
  if (modifiers.length === 0) {
    return null
  }

  const next = nextModifierToActivate(modifiers)
  const activatedCount = countActivatedModifiers(modifiers)

  return (
    <div
      className="flex flex-col gap-1.5"
      data-testid="guild-raid-prime-modifiers"
    >
      <span
        className="text-xs text-muted-foreground"
        data-testid="guild-raid-modifiers-count"
      >
        {t("guildRaids.status.modifiersHit", {
          active: activatedCount,
          total: modifiers.length,
        })}
      </span>
      <DetailsOverlay
        description={t("guildRaids.status.modifiersHit", {
          active: activatedCount,
          total: modifiers.length,
        })}
        testId="guild-raid-modifiers-dialog"
        title={t("guildRaids.status.modifiersDialogTitle", {
          name: prime.name,
        })}
        trigger={
          <Pressable
            className="flex w-full items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-left"
            data-testid="guild-raid-next-modifier-trigger"
          >
            {next ? (
              <RaidModifierRow modifier={next} />
            ) : (
              <span className="text-sm text-muted-foreground">
                {t("guildRaids.status.modifiersAllActive")}
              </span>
            )}
            <ChevronRight
              aria-hidden="true"
              className="size-icon-sm shrink-0 text-muted-foreground"
            />
          </Pressable>
        }
      >
        <RaidModifierList modifiers={modifiers} />
      </DetailsOverlay>
    </div>
  )
}

export function GuildRaidPrimeCard({
  isMobile,
  prime,
  position,
}: {
  isMobile: boolean
  prime: GuildRaidPrimeView
  position: "left" | "right"
}) {
  const { t } = useTranslation("dailies")
  const hp =
    prime.hp.kind === "known"
      ? { remaining: prime.hp.remaining, maximum: prime.hp.max }
      : { remaining: 0, maximum: 0 }
  const positionLabel = t(
    position === "left"
      ? "guildRaids.status.primeLeftLabel"
      : "guildRaids.status.primeRightLabel"
  )
  const hpText =
    prime.hp.kind === "known"
      ? t("guildRaids.status.hp", {
          remaining: prime.hp.remaining,
          max: prime.hp.max,
        })
      : t("guildRaids.status.hpUnavailable")

  if (isMobile) {
    return (
      <Card data-testid="guild-raid-prime-card">
        <CardContent className="flex flex-col gap-3 p-3">
          <div className="flex items-center gap-3">
            <RaidBossPortrait
              size="portrait-sm"
              className="shrink-0"
              name={prime.name}
              src={prime.portraitSrc}
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-medium">
                  {prime.name}
                </span>
                <span className="text-xs text-muted-foreground">
                  {positionLabel}
                </span>
              </div>
              <div
                className="flex flex-col gap-0.5"
                data-testid="guild-raid-prime-hp"
              >
                <RaidHpBar {...hp} size="sm" />
                <span className="text-xs text-muted-foreground">{hpText}</span>
              </div>
            </div>
          </div>
          <ModifiersSection prime={prime} />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card data-testid="guild-raid-prime-card">
      <CardHeader className="flex-row items-center gap-3">
        <RaidBossPortrait
          name={prime.name}
          src={prime.portraitSrc}
          size="portrait-md"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <CardDescription>{positionLabel}</CardDescription>
          <CardTitle className="truncate">{prime.name}</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-1" data-testid="guild-raid-prime-hp">
          <RaidHpBar {...hp} />
          <span className="text-sm text-muted-foreground">{hpText}</span>
        </div>
        <ModifiersSection prime={prime} />
      </CardContent>
    </Card>
  )
}
