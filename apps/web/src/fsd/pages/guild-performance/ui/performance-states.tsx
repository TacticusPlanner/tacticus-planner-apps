import { useTranslation } from "react-i18next"
import { Lock, Swords } from "lucide-react"
import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { EmptyState } from "@/shared/ui"

/** A skeleton in the shape of a tab: a totals line, a list beside a detail block. */
export function PerformanceSkeleton() {
  const { t } = useTranslation("guildPerformance")
  return (
    <div
      aria-busy="true"
      aria-label={t("state.loading")}
      className="flex flex-col gap-4"
      role="status"
    >
      <Skeleton className="h-10 w-full" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Skeleton className="h-80 w-full" />
        <Skeleton className="h-80 w-full" />
      </div>
    </div>
  )
}

export function LoadFailure({
  season,
  retry,
}: {
  season: number | null
  retry: () => void
}) {
  const { t } = useTranslation("guildPerformance")
  return (
    <Alert data-testid="gp-load-error" variant="destructive">
      <AlertDescription className="flex flex-col items-start gap-2">
        <span className="font-semibold">
          {season === null
            ? t("state.failure.titleLatest")
            : t("state.failure.title", { season })}
        </span>
        <span>{t("state.failure.body")}</span>
        <Button onClick={retry} size="sm" variant="outline">
          {t("state.retry")}
        </Button>
      </AlertDescription>
    </Alert>
  )
}

export function NoSeasonYet({ guildName }: { guildName: string }) {
  const { t } = useTranslation("guildPerformance")
  return (
    <EmptyState
      description={t("state.noSeason.body", { guild: guildName })}
      icon={Swords}
      testId="gp-no-season"
      title={t("state.noSeason.title")}
    />
  )
}

/** A stored season the guild has no hits in yet, such as one that has just started. */
export function NoHitsInSeason({ season }: { season: number }) {
  const { t } = useTranslation("guildPerformance")
  return (
    <EmptyState
      description={t("state.noHits.body")}
      icon={Swords}
      testId="gp-no-hits"
      title={t("state.noHits.title", { season })}
    />
  )
}

export function NoAccess() {
  const { t } = useTranslation("guildPerformance")
  return (
    <EmptyState
      description={t("state.noAccess.body")}
      icon={Lock}
      testId="gp-no-access"
      title={t("state.noAccess.title")}
    />
  )
}

export function NoBossPicked({ reset }: { reset: () => void }) {
  const { t } = useTranslation("guildPerformance")
  return (
    <EmptyState
      actions={
        <Button onClick={reset} variant="outline">
          {t("state.resetToDefault")}
        </Button>
      }
      testId="gp-no-boss"
      title={t("state.noBoss")}
      variant="no-match"
    />
  )
}

export function EmptyFilter({ reset }: { reset: () => void }) {
  const { t } = useTranslation("guildPerformance")
  return (
    <EmptyState
      actions={
        <Button onClick={reset} variant="outline">
          {t("filters.clear")}
        </Button>
      }
      testId="gp-empty-filter"
      title={t("state.emptyFilter")}
      variant="no-match"
    />
  )
}

export function UnconfirmedBanner() {
  const { t } = useTranslation("guildPerformance")
  return (
    <Alert data-testid="gp-unconfirmed" variant="warning">
      <AlertDescription>{t("state.unconfirmed")}</AlertDescription>
    </Alert>
  )
}

export function OwnOnlyNote() {
  const { t } = useTranslation("guildPerformance")
  return (
    <p
      className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground"
      data-testid="gp-own-only"
    >
      {t("state.ownOnly")}
    </p>
  )
}
