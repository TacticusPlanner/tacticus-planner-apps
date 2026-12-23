import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { Progress } from "@workspace/ui/components/progress"
import { cn } from "@workspace/ui/lib/utils"

import { fmtCompact } from "@/entities/guild-raid/performance"
import { dateTimeFormat, numberFormat } from "@/shared/lib"
import { HintLines, HintTrigger } from "@/shared/ui"

import { burnedText, countText } from "../../model/readiness-view"
import type { ReadinessTiles as Tiles } from "../../model/readiness-view"

/**
 * What the guild holds now (spec: guild-performance-readiness): tokens ready, bombs available, and who is capped. On
 * a phone, three small tiles in one row with the chips and the bombs' damage under them.
 */
export function ReadinessTiles({
  tiles,
  locale,
}: {
  tiles: Tiles
  locale: string
}) {
  const { t } = useTranslation("guildPerformance")
  const isMobile = useIsMobile()
  const { tokens, bombs, capped } = tiles
  const format = numberFormat(locale)
  const held = countText(tokens.held, tokens.heldAtMost, locale)
  const everySlotShared = tokens.shared === tokens.slots
  const chips = (
    <>
      {tokens.notShared > 0 ? (
        <SlotsChip
          hint={t("readiness.tiles.notSharedHint")}
          label={t("readiness.tiles.notShared", { slots: tokens.notShared })}
        />
      ) : null}
      {tokens.noData > 0 ? (
        <SlotsChip
          hint={t("readiness.tiles.noDataHint")}
          label={t("readiness.tiles.noData", { slots: tokens.noData })}
        />
      ) : null}
    </>
  )
  const hasChips = tokens.notShared > 0 || tokens.noData > 0

  return (
    <div className="flex flex-col gap-2" data-testid="readiness-tiles">
      <div className="grid grid-cols-3 gap-2 md:gap-3">
        <Tile
          caption={
            everySlotShared
              ? t("readiness.tiles.everySlot")
              : t("readiness.tiles.visibleSlots", {
                  held,
                  shared: format.format(tokens.shared),
                })
          }
          compact={isMobile}
          label={t("readiness.tiles.tokens")}
          share={tokens.slots > 0 ? tokens.held / tokens.slots : 0}
          testId="readiness-tile-tokens"
          value={t("readiness.tiles.ofSlots", {
            held,
            slots: format.format(tokens.slots),
          })}
        >
          {hasChips && !isMobile ? (
            <span className="flex flex-wrap gap-1.5">{chips}</span>
          ) : null}
        </Tile>
        <Tile
          caption={t("readiness.tiles.ofPlayers", { count: bombs.players })}
          compact={isMobile}
          indicatorClassName="bg-band-above"
          label={t("readiness.tiles.bombs")}
          share={bombs.players > 0 ? bombs.ready / bombs.players : 0}
          testId="readiness-tile-bombs"
          value={format.format(bombs.ready)}
          valueClassName="text-band-above"
          details={
            isMobile ? null : <BombDetails bombs={bombs} locale={locale} />
          }
        />
        <Tile
          alert={capped.count > 0}
          caption={
            capped.count === 0
              ? t("readiness.tiles.nobodyCapped")
              : capped.names.length > 0
                ? capped.names.join(", ")
                : t("readiness.tiles.wasting")
          }
          compact={isMobile}
          label={t("readiness.tiles.capped")}
          testId="readiness-tile-capped"
          value={format.format(capped.count)}
          valueClassName={capped.count > 0 ? "text-destructive" : undefined}
          details={
            capped.burned ? (
              <span className="text-xs tabular-nums">
                {t("readiness.tiles.burned", {
                  tokens: burnedText(capped.burned, locale, 0),
                  season: capped.burned.season,
                })}
              </span>
            ) : null
          }
        />
      </div>
      {hasChips && isMobile ? (
        <span className="flex flex-wrap gap-1.5">{chips}</span>
      ) : null}
      {isMobile ? <BombDetails bombs={bombs} locale={locale} /> : null}
    </div>
  )
}

/** What the ready bombs do together, those of the usually active players, and how many are only assumed. */
function BombDetails({
  bombs,
  locale,
}: {
  bombs: Tiles["bombs"]
  locale: string
}) {
  const { t } = useTranslation("guildPerformance")
  const { damage, active, assumed } = bombs
  const sum = (value: NonNullable<Tiles["bombs"]["damage"]>) =>
    t("readiness.bombs.damage", {
      min: fmtCompact(value.min, locale),
      max: fmtCompact(value.max, locale),
      average: fmtCompact(value.average, locale),
    })
  const hours = dateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
  }).formatRange(active.fromMs, active.toMs)
  const activeText = [
    t("readiness.bombs.active", { count: active.ready }),
    active.damage && sum(active.damage),
  ]
    .filter(Boolean)
    .join(": ")
  return (
    <span
      className="flex flex-col items-start gap-1 text-xs"
      data-testid="readiness-bombs"
    >
      {damage ? (
        <span className="tabular-nums">
          {t("readiness.bombs.ready", { count: bombs.ready })}: {sum(damage)}
        </span>
      ) : null}
      <HintTrigger
        className="text-muted-foreground tabular-nums"
        hint={<HintLines lines={[hours, t("readiness.bombs.activeHint")]} />}
        label={`${activeText}. ${hours}. ${t("readiness.bombs.activeHint")}`}
        touchTarget
      >
        {activeText}
      </HintTrigger>
      {assumed > 0 ? (
        <SlotsChip
          hint={t("readiness.bombs.assumedHint")}
          label={t("readiness.bombs.assumed", { count: assumed })}
        />
      ) : null}
    </span>
  )
}

function Tile({
  label,
  value,
  caption,
  share,
  indicatorClassName,
  valueClassName,
  alert = false,
  compact,
  testId,
  details,
  children,
}: {
  label: string
  value: string
  caption: string
  /** The bar's fill, 0…1; left out for a tile without one. */
  share?: number
  indicatorClassName?: string
  valueClassName?: string
  alert?: boolean
  compact: boolean
  testId: string
  /** Below the caption. */
  details?: ReactNode
  children?: ReactNode
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        "flex min-w-0 flex-col gap-1 rounded-lg border bg-card",
        compact ? "p-2" : "p-4",
        alert && "border-destructive"
      )}
      data-testid={testId}
    >
      <h2 className="text-xs text-muted-foreground">{label}</h2>
      <span
        className={cn(
          "font-semibold tabular-nums",
          compact ? "text-lg" : "text-2xl",
          valueClassName
        )}
      >
        {value}
      </span>
      {share === undefined ? null : (
        <Progress
          aria-label={label}
          indicatorClassName={indicatorClassName}
          value={share * 100}
        />
      )}
      {children}
      <span className="text-xs wrap-break-word text-muted-foreground">
        {caption}
      </span>
      {details}
    </section>
  )
}

function SlotsChip({ label, hint }: { label: string; hint: string }) {
  return (
    <HintTrigger
      className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground"
      hint={hint}
      label={`${label}: ${hint}`}
      touchTarget
    >
      {label}
    </HintTrigger>
  )
}
