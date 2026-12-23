import { useTranslation } from "react-i18next"
import { ArrowRight } from "lucide-react"
import { shardIcon } from "@workspace/game-catalog"
import type { Rank } from "@workspace/game-domain"
import { Skeleton } from "@workspace/ui/components/skeleton"

import type { UpgradeStep } from "@/entities/legendary-event"
import { useGoalLabels } from "@/features/legendary-event-goals"
import type { ScarcestResource } from "@/entities/goal-farming"
import { formatEstimateDate, numberFormat, useDateLocale } from "@/shared/lib"
import { energyIconUrl, EntityIcon, RankBadge, UpgradeIcon } from "@/shared/ui"

import { doneByDate } from "../../model/plan-wizard/plan-upgrades"
import type { UpgradeFarming } from "../../model/plan-wizard/plan-upgrades"
import { recommendationParts } from "../../model/plan-wizard/upgrades-step.model"

/** What an upgrade takes: energy, when it is ready and the resource it lacks most. */
export function FarmingFacts({
  farming,
  nowMs,
}: {
  farming: UpgradeFarming
  nowMs: number
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground tabular-nums">
      {farming.energy > 0 ? (
        <span className="flex items-center gap-1">
          <EntityIcon alt="" size="icon" src={energyIconUrl} />
          {t("planWizard.upgrades.energy", {
            energy: numberFormat(i18n.language).format(farming.energy),
          })}
        </span>
      ) : (
        <span>
          {farming.days > 0
            ? t("planWizard.upgrades.noEnergy")
            : t("planWizard.upgrades.inStock")}
        </span>
      )}
      <ReadyDate farming={farming} nowMs={nowMs} />
      {farming.scarcest ? <Scarcest resource={farming.scarcest} /> : null}
    </div>
  )
}

/** The day it is done, as the Goals page's Done by says it, or why it has none. */
function ReadyDate({
  farming: { days, undated },
  nowMs,
}: {
  farming: UpgradeFarming
  nowMs: number
}) {
  const { t } = useTranslation("legendaryEvents")
  const dateLocale = useDateLocale()
  switch (undated) {
    case "pending":
      return (
        <>
          <span className="sr-only">{t("planWizard.placement.loading")}</span>
          <Skeleton className="h-4 w-32" />
        </>
      )
    case "needsOrbs":
      return <span>{t("planWizard.placement.needOrbs", { count: 1 })}</span>
    case "blocked":
      return <span>{t("planWizard.placement.undated", { count: 1 })}</span>
    case undefined:
      return (
        <span>
          {t("planWizard.upgrades.ready", {
            date: formatEstimateDate(
              doneByDate(days, nowMs),
              dateLocale,
              "shortWithYear"
            ),
          })}
        </span>
      )
  }
}

/** "Diamond I → Diamond II" with the rank icons, then what comes first: Unlock and the ascension the
 *  rank needs (spec: recommendations rank units up). */
export function RankChange({
  from,
  steps,
}: {
  from: Rank | null
  steps: readonly UpgradeStep[]
}) {
  const { t } = useTranslation("legendaryEvents")
  const labels = useGoalLabels()
  const parts = recommendationParts(steps)
  if (!parts) return null
  const ascension = parts.ascendsTo ? labels.progression(parts.ascendsTo) : null
  const first =
    parts.unlocksFirst && ascension
      ? t("planWizard.upgrades.unlocksAndAscendsFirst", { target: ascension })
      : parts.unlocksFirst
        ? t("planWizard.upgrades.unlocksFirst")
        : ascension
          ? t("planWizard.upgrades.ascendsFirst", { target: ascension })
          : null
  return (
    <>
      {parts.main.kind === "rank" ? (
        <span
          className="flex flex-wrap items-center gap-x-1.5"
          data-testid="plan-wizard-upgrade-rank"
        >
          {from ? (
            <>
              <RankBadge rank={from} />
              <ArrowRight
                aria-label={t("planWizard.upgrades.rankTo")}
                className="size-icon-sm text-muted-foreground"
              />
            </>
          ) : null}
          <RankBadge rank={parts.main.rank} />
        </span>
      ) : (
        <span>{labels.step(parts.main)}</span>
      )}
      {first ? (
        <span
          className="text-muted-foreground"
          data-testid="plan-wizard-upgrade-first"
        >
          {first}
        </span>
      ) : null}
    </>
  )
}

/** The resource most of the energy goes to, with how many are missing. */
function Scarcest({ resource }: { resource: ScarcestResource }) {
  const { t, i18n } = useTranslation(["legendaryEvents", "upgrades"])
  const count = numberFormat(i18n.language).format(resource.missing)
  return (
    <span
      className="flex min-w-0 items-center gap-1"
      data-testid="plan-wizard-upgrade-scarcest"
    >
      {resource.kind === "upgrade" ? (
        <UpgradeIcon id={resource.id} rarity={resource.rarity} size="icon" />
      ) : (
        <EntityIcon
          alt=""
          size="icon"
          src={shardIcon(resource.kind === "shards" ? "Regular" : "Mythic")}
        />
      )}
      {t("legendaryEvents:planWizard.upgrades.scarcest", {
        count: resource.missing,
        amount: count,
        name:
          resource.kind === "upgrade"
            ? t(`upgrades:${resource.id}` as never, {
                defaultValue: resource.name,
              })
            : t(
                `legendaryEvents:planWizard.upgrades.resource.${resource.kind}`,
                { count: resource.missing }
              ),
      })}
    </span>
  )
}
