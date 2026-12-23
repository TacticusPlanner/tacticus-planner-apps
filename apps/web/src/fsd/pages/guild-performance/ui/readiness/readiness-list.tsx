import { useState } from "react"
import { useTranslation } from "react-i18next"
import { ChevronRight } from "lucide-react"
import { Pressable } from "@workspace/ui/components/pressable"
import { cn } from "@workspace/ui/lib/utils"

import { StatusChip } from "@/entities/guild-raid/performance"
import { formatRelativeTime } from "@/shared/lib"
import { DetailsSheet, TruncatedText } from "@/shared/ui"

import { burnedText, sortReadiness } from "../../model/readiness-view"
import type { ReadinessRowView } from "../../model/readiness-view"
import type { RaidComp } from "../../model/use-raid-comps"
import { BombIcon, CompIcons, NoFigures, TokenPips } from "./readiness-parts"
import { ShowMore } from "./show-more"
import { useCountdownText } from "../../model/use-countdown-text"

/** The roster on a phone: compact rows in the default order, whose details open in a sheet. */
export function ReadinessList({
  rows,
  nowMs,
  locale,
  comp,
  firstRows,
}: {
  rows: readonly ReadinessRowView[]
  /** The estimate's now, not the device's. */
  nowMs: number
  locale: string
  comp: (id: string) => RaidComp
  firstRows: number
}) {
  const [showAll, setShowAll] = useState(false)
  const sorted = sortReadiness(rows)
  const shown = showAll ? sorted : sorted.slice(0, firstRows)
  return (
    <div className="flex flex-col gap-2" data-testid="readiness-list">
      <ul className="flex flex-col gap-2">
        {shown.map((row) => (
          <li key={row.key}>
            <PlayerRow comp={comp} locale={locale} nowMs={nowMs} row={row} />
          </li>
        ))}
      </ul>
      <ShowMore
        hidden={sorted.length - shown.length}
        onShow={() => setShowAll(true)}
      />
    </div>
  )
}

function PlayerRow({
  row,
  nowMs,
  locale,
  comp,
}: {
  row: ReadinessRowView
  nowMs: number
  locale: string
  comp: (id: string) => RaidComp
}) {
  const { t } = useTranslation("guildPerformance")
  const countdown = useCountdownText(nowMs, locale)
  const { tokens, bomb } = row
  const name = row.player.label ?? ""
  const synced = formatRelativeTime(row.syncedAtMs, locale, nowMs)
  const bombText = bomb?.ready
    ? t("readiness.bombReady")
    : t("readiness.bombNotReady")

  return (
    <DetailsSheet
      description={
        synced
          ? t("readiness.synced", { time: synced })
          : tokens
            ? t("readiness.fromHits")
            : t("readiness.neverSynced")
      }
      testId="readiness-details"
      title={name}
      trigger={
        <Pressable
          className={cn(
            "flex w-full items-center gap-2 rounded-lg border bg-card p-3 text-sm",
            tokens?.capped
              ? "border-destructive bg-destructive/10"
              : row.player.isCaller && "bg-primary/5"
          )}
          data-capped={tokens?.capped || undefined}
          data-testid="readiness-row"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex min-w-0 items-center gap-1.5 font-medium">
              <TruncatedText className="min-w-0">{name}</TruncatedText>
              {row.player.isCaller ? <StatusChip kind="you" /> : null}
            </span>
            {tokens ? (
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <TokenPips tokens={tokens} />
                <span className="text-xs text-muted-foreground tabular-nums">
                  {countdown(tokens.next)}
                </span>
              </span>
            ) : (
              <NoFigures state={row.state} />
            )}
            {row.onlyYouSee ? (
              <span className="text-xs text-muted-foreground">
                {t("readiness.onlyYou")}
              </span>
            ) : null}
          </span>
          {bomb ? (
            <span
              aria-label={t("readiness.bombLabel", { state: bombText })}
              role="img"
            >
              <BombIcon ready={bomb.ready} />
            </span>
          ) : null}
          <ChevronRight
            aria-hidden
            className="size-icon-sm shrink-0 text-muted-foreground"
          />
        </Pressable>
      }
    >
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 text-sm">
        {row.burned ? (
          <>
            <dt className="text-muted-foreground">
              {t("readiness.columns.burned")}
            </dt>
            <dd className="tabular-nums">
              {burnedText(row.burned, locale, 1)}
            </dd>
          </>
        ) : null}
        {bomb ? (
          <>
            <dt className="text-muted-foreground">
              {t("readiness.columns.bomb")}
            </dt>
            <dd>{bomb.ready ? bombText : countdown(bomb.next)}</dd>
          </>
        ) : null}
        <dt className="text-muted-foreground">
          {t("readiness.columns.teams")}
        </dt>
        <dd>
          <CompIcons comp={comp} ids={row.compIds} />
        </dd>
      </dl>
    </DetailsSheet>
  )
}
