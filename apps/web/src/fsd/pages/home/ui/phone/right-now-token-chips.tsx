import { useEffect, useState } from "react"
import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { gameModeTokenIcon } from "@workspace/game-catalog"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"

import { useNow } from "@/shared/lib"
import { usePlayerDataSyncStatus } from "@/features/player-data-sync"
import { EmptyState, EntityIcon, LocalReadFailure } from "@/shared/ui"

import {
  homeRememberedCounts,
  rememberCount,
  rememberedCount,
} from "../../model/remembered-count"
import { formatExactCountdown } from "../../model/token-availability/format-exact-countdown"
import {
  cappedFirst,
  tokenCountdown,
  tokenFillPercent,
} from "../../model/token-availability/token-countdown"
import {
  collectTokenEntries,
  TOKEN_TICK_MS,
  tokenLabelI18nKeys,
  tokenShortLabelI18nKeys,
  useTokenRead,
} from "../../model/token-availability/token-entries"
import type { TokenEntry } from "../../model/token-availability/token-entries"
import {
  countCapped,
  tokenDestination,
} from "../../model/token-availability/token-chips"
import { useHomeItemTap } from "../../model/use-home-analytics"
import { HomeSectionHeading } from "./home-carousel"

/** Five equal columns, one per token type, so every token shows at once without scrolling. */
const TOKEN_GRID = "grid grid-cols-5 gap-1"

/**
 * The phone Home's "Right now": one row of upright tiles, one per synced token type (a 40px ring
 * over a short name, the count and Capped or when the next token comes), capped ones first, under
 * a heading that counts the capped ones.
 */
export function RightNowTokenChips() {
  const { t } = useTranslation("common")
  const read = useTokenRead()
  const nowMs = useNow(TOKEN_TICK_MS)
  const tap = useHomeItemTap()
  const [placeholders] = useState(() =>
    rememberedCount(homeRememberedCounts.tokens)
  )
  const entries =
    read.status === "ready" && read.data[0]
      ? cappedFirst(collectTokenEntries(read.data[0].gameModeTokens))
      : []
  const tokenCount = read.status === "ready" ? entries.length : null
  useEffect(() => {
    if (tokenCount !== null) {
      rememberCount(homeRememberedCounts.tokens, tokenCount)
    }
  }, [tokenCount])

  const body = (() => {
    if (read.status === "error") return <LocalReadFailure retry={read.retry} />
    if (read.status === "loading") {
      if (placeholders === 0) {
        // Last time there was no token data: hold the one-row empty state's height, not a tile's.
        return (
          <div data-testid="token-availability-loading" role="status">
            <span className="sr-only">{t("home.tokens.loading")}</span>
            <Skeleton aria-hidden="true" className="h-16.5 rounded-lg" />
          </div>
        )
      }
      return (
        <div
          className={TOKEN_GRID}
          data-testid="token-availability-loading"
          role="status"
        >
          <span className="sr-only">{t("home.tokens.loading")}</span>
          {Array.from({ length: placeholders }, (_, index) => (
            <Skeleton
              aria-hidden="true"
              className="h-28.5 rounded-2xl"
              key={index}
            />
          ))}
        </div>
      )
    }
    if (entries.length === 0) {
      return (
        <EmptyState
          actions={<SyncNowButton />}
          size="compact"
          testId="token-availability-empty"
          title={t("home.tokens.empty")}
        />
      )
    }
    const observedAt = read.data[1].get("live-progress")?.updatedAt
    const observedAtMs = observedAt ? Date.parse(observedAt) : nowMs
    return (
      <ul aria-label={t("home.tokens.title")} className={TOKEN_GRID}>
        {entries.map((entry, index) => (
          <li className="min-w-0" key={entry.key}>
            <TokenChip
              entry={entry}
              nowMs={nowMs}
              observedAtMs={observedAtMs}
              onTap={() => tap("rightNow", entry.key, index)}
            />
          </li>
        ))}
      </ul>
    )
  })()
  const cappedCount = countCapped(entries)

  return (
    <section
      aria-labelledby="home-right-now-heading"
      className="flex flex-col gap-2"
      data-testid="token-availability"
      id="home-right-now"
    >
      <HomeSectionHeading
        action={
          cappedCount > 0 ? (
            <span
              className="text-sm text-muted-foreground"
              data-testid="home-right-now-capped"
            >
              {t("home.phone.cappedCount", { count: cappedCount })}
            </span>
          ) : null
        }
        id="home-right-now-heading"
        title={t("home.rightNow.title")}
      />
      {body}
    </section>
  )
}

function TokenChip({
  entry,
  nowMs,
  observedAtMs,
  onTap,
}: {
  entry: TokenEntry
  nowMs: number
  observedAtMs: number
  onTap: () => void
}) {
  const { t } = useTranslation("common")
  const countdown = tokenCountdown(entry.bucket, observedAtMs, nowMs)
  const isCapped = countdown.kind === "full"
  const status =
    countdown.kind === "full"
      ? t("home.tokens.full")
      : countdown.kind === "due"
        ? t("home.phone.tokenDue")
        : countdown.kind === "pending"
          ? formatExactCountdown(countdown.targetMs, nowMs)
          : null
  const destination = tokenDestination(entry.labelKey)
  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "mb-1 grid size-10 shrink-0 place-items-center rounded-full",
          isCapped
            ? "[--token-ring:var(--warning-foreground)]"
            : "[--token-ring:var(--primary)]"
        )}
        style={{
          background: `conic-gradient(var(--token-ring) ${tokenFillPercent(entry.bucket)}%, var(--muted) 0)`,
        }}
      >
        <span className="grid size-8 place-items-center rounded-full bg-card">
          <EntityIcon
            alt=""
            size="icon-md"
            src={gameModeTokenIcon(entry.labelKey)}
          />
        </span>
      </span>
      {/* The short name fits the narrow tile; screen readers get the full one. */}
      <span
        aria-hidden="true"
        className="w-full truncate text-xs tracking-tight text-muted-foreground"
      >
        {t(tokenShortLabelI18nKeys[entry.labelKey])}
      </span>
      <span className="sr-only">{t(tokenLabelI18nKeys[entry.labelKey])}</span>
      <span className="text-sm font-semibold tabular-nums">
        {entry.bucket.current}/{entry.bucket.max}
      </span>
      {status ? (
        <span
          className={cn(
            "text-xs tabular-nums",
            isCapped
              ? "font-semibold text-warning-foreground"
              : "text-muted-foreground"
          )}
        >
          {status}
        </span>
      ) : null}
    </>
  )
  const className =
    "relative flex h-full flex-col items-center rounded-2xl border bg-card py-2 text-center"

  return destination ? (
    <Link
      className={cn(className, "interactive-surface")}
      data-capped={isCapped}
      data-testid={`token-chip-${entry.key}`}
      onClick={onTap}
      to={destination}
    >
      {content}
    </Link>
  ) : (
    <div
      className={className}
      data-capped={isCapped}
      data-testid={`token-chip-${entry.key}`}
    >
      {content}
    </div>
  )
}

/** The token empty state's action: tokens come from a sync. */
function SyncNowButton() {
  const { t } = useTranslation("common")
  const { syncDisabled, syncNow } = usePlayerDataSyncStatus()
  return (
    <Button
      disabled={syncDisabled}
      onClick={() => syncNow()}
      size="sm"
      variant="outline"
    >
      {t("manageAccount.playerData.syncNow")}
    </Button>
  )
}
