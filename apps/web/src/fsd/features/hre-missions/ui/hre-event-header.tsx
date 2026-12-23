import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { characterIcon, onslaughtAllianceIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { unitLibraryPath } from "@/entities/unit"
import { formatEventCountdown } from "@/shared/lib"
import { EntityIcon, EventIcon } from "@/shared/ui"

import type { HreInstanceState } from "../model/use-hre-instance"

/**
 * The HRE tab's event header: the featured hero (icon, localized name linked to its Library page,
 * alliance) and the countdown, labelled "Upcoming" or "Past" like the event picker, which holds the
 * dates. A past event has no countdown. A hero id that does not resolve shows the raw id alone. Loading shows a skeleton, a failed read the retryable error.
 */
export function HreEventHeader({ state }: { state: HreInstanceState }) {
  const { t, i18n } = useTranslation(["hre", "common", "characters"])

  if (state.status === "loading") {
    return <Skeleton className="h-14 w-full" data-testid="hre-header-loading" />
  }
  if (state.status === "error") {
    return (
      <Alert data-testid="hre-header-error" variant="destructive">
        <AlertDescription className="flex flex-wrap items-center gap-3">
          {t("hre:status.error")}
          <Button onClick={state.retry} size="sm" variant="outline">
            {t("hre:status.retry")}
          </Button>
        </AlertDescription>
      </Alert>
    )
  }
  const { instance, hero, nowMs } = state
  if (!instance) {
    return (
      <p
        className="text-sm text-muted-foreground"
        data-testid="hre-header-none"
      >
        {t("hre:status.none")}
      </p>
    )
  }

  const startMs = Date.parse(instance.entry.startUtc)
  const endMs = Date.parse(instance.entry.endUtc)
  const running = instance.status === "running"
  const past = instance.status === "past"
  const name = hero
    ? t(`characters:${hero.id}`, { defaultValue: hero.name })
    : (instance.featuredCharacterId ?? t("hre:status.unknownHero"))
  const icon = hero ? characterIcon(hero.id as UnitId) : undefined

  return (
    <div className="flex items-start gap-3" data-testid="hre-header">
      {icon ? (
        <EntityIcon
          size="portrait-sm"
          alt=""
          className="shrink-0 rounded-full"
          src={icon}
        />
      ) : (
        <EventIcon
          size="icon-2xl"
          className="shrink-0"
          definitionId={instance.entry.definitionId}
          definitionType="NewCharacterEvent"
        />
      )}
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold" data-testid="hre-header-hero">
            {hero ? (
              <Link
                // The tap area grows on touch without changing the title's height.
                className="relative hover:underline pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-3"
                to={unitLibraryPath("character", hero.id)}
              >
                {name}
              </Link>
            ) : (
              name
            )}
          </p>
          {hero ? (
            <Badge data-testid="hre-header-alliance" variant="secondary">
              {hero.alliance === "Neutral" ? null : (
                <EntityIcon
                  alt=""
                  size="icon"
                  src={onslaughtAllianceIcon(hero.alliance)}
                />
              )}
              {t(`common:alliances.${hero.alliance}` as never, {
                defaultValue: hero.alliance,
              })}
            </Badge>
          ) : null}
          {running ? null : past ? (
            <Badge data-testid="hre-header-past" variant="outline">
              {t("hre:status.past")}
            </Badge>
          ) : (
            <Badge data-testid="hre-header-preview" variant="outline">
              {t("hre:status.upcoming")}
            </Badge>
          )}
        </div>
        {past ? null : (
          <p
            className="text-sm text-muted-foreground"
            data-testid="hre-header-countdown"
          >
            {t(running ? "hre:status.endsIn" : "hre:status.startsIn", {
              when: formatEventCountdown(
                running ? endMs : startMs,
                nowMs,
                i18n.language
              ),
            })}
          </p>
        )}
      </div>
    </div>
  )
}
