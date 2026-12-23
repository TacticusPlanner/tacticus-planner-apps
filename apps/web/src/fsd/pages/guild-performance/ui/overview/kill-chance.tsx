import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"

import { fmtFull, fmtPct } from "@/entities/guild-raid/performance"
import type { GuildRaidReadinessTotals } from "@/entities/guild-raid/performance"
import { HintLines, HintTrigger } from "@/shared/ui"

import { bombsNeeded, killChance } from "../../model/kill-chance"
import { BombIcon } from "../readiness/readiness-parts"

/** From this chance on, the figure is green. */
const LIKELY = 0.9

/** A whole percent that claims neither certainty nor impossibility unless it is one. */
function fmtChance(chance: number, locale: string) {
  if (chance > 0 && chance < 0.01) return `<${fmtPct(0.01, locale)}`
  if (chance > 0.99 && chance < 1) return `>${fmtPct(0.99, locale)}`
  return fmtPct(chance, locale)
}

/**
 * The chance that the guild's ready bombs kill a target with `hp` left, and that those of the players usually active at
 * this hour do. Nothing for a dead target or while nobody can tell what a bomb does.
 */
export function KillChance({
  hp,
  totals,
  locale,
}: {
  hp: number
  totals: GuildRaidReadinessTotals | null
  locale: string
}) {
  const { t } = useTranslation("guildPerformance")
  if (hp <= 0 || !totals?.bombDamage) return null
  const { bombDamage, bombsReady, activeNow } = totals
  const all = killChance(hp, bombsReady, bombDamage)
  const allText = t("overview.bombs.chance", {
    chance: fmtChance(all, locale),
  })
  const activeText =
    all > 0
      ? t("overview.bombs.chanceActive", {
          chance: fmtChance(
            killChance(hp, activeNow.bombsReady, bombDamage),
            locale
          ),
        })
      : null
  const { least, most } = bombsNeeded(hp, bombDamage)
  const hints = [
    least === most
      ? t("overview.bombs.needed", {
          count: most,
          bombs: fmtFull(most, locale),
        })
      : t("overview.bombs.neededRange", {
          least: fmtFull(least, locale),
          most: fmtFull(most, locale),
        }),
    t("overview.bombs.each", {
      lowest: fmtFull(bombDamage.lowest, locale),
      highest: fmtFull(bombDamage.highest, locale),
    }),
  ]
  return (
    <HintTrigger
      className="justify-center text-center text-xs"
      hint={<HintLines lines={hints} />}
      label={[allText, activeText, ...hints].filter(Boolean).join(". ")}
      touchTarget
    >
      <span
        className="flex flex-col items-center gap-0.5"
        data-testid="overview-kill-chance"
      >
        <span
          className={cn(
            "inline-flex items-center gap-1.5",
            all === 0
              ? "text-muted-foreground"
              : cn("font-medium", all >= LIKELY && "text-band-above")
          )}
        >
          <BombIcon ready={all > 0} />
          {allText}
        </span>
        {activeText ? (
          <span className="text-muted-foreground">{activeText}</span>
        ) : null}
      </span>
    </HintTrigger>
  )
}
