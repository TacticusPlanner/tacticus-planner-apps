import { useTranslation } from "react-i18next"
import {
  gameModeTokenIcon,
  heroReleaseEventResourceIcon,
} from "@workspace/game-catalog"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Label } from "@workspace/ui/components/label"

import type { HreStep } from "@/entities/hre-mission"
import { useNumberFormat } from "@/shared/lib"
import { energyIconUrl, EntityIcon, HowToRead } from "@/shared/ui"

import type { RefillOption } from "../../model/hre-get-ready"
import type { EarnablePoints } from "../../model/hre-payoff-view"
import { StepLabel } from "./payoff-parts"
import { RefillSelect } from "./refill-select"

/**
 * About how many points the player can earn: a day's energy, Arena and Guild Raid tokens at what each
 * pays, the energy saved for day 1, and the tier that total reaches at the picked rank and spend.
 */
export function EarnableCard({
  earnable,
  reached,
  refills,
  refill,
  onRefillsChange,
  planned,
  onPlan,
}: {
  earnable: EarnablePoints
  /** The tier the estimate ends at, or null before the unlock; unused without an end total. */
  reached: HreStep | null
  refills: readonly RefillOption[]
  refill: RefillOption
  onRefillsChange: (refills: string) => void
  /** The estimate is the planned points already. */
  planned: boolean
  /** Makes the estimate the planned points; null once the event runs. */
  onPlan: (() => void) | null
}) {
  const { t } = useTranslation("hre")
  const numbers = useNumberFormat()
  const { daily, days, saved, left, end, sinceEntry } = earnable
  return (
    <Card data-testid="hre-earnable">
      <CardHeader>
        <CardTitle>{t("payoff.earnable.title")}</CardTitle>
        <CardDescription>{t("payoff.earnable.description")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="space-y-1" data-testid="hre-earnable-total">
          <p className="text-base font-semibold">
            {end === null
              ? t("payoff.earnable.toCome", { points: numbers.format(left) })
              : t("payoff.earnable.total", { points: numbers.format(end) })}
          </p>
          {end === null ? (
            <p className="text-muted-foreground">
              {t("payoff.earnable.enterPoints")}
            </p>
          ) : (
            <p className="flex flex-wrap items-center gap-x-1.5">
              <span className="text-muted-foreground">
                {t("payoff.earnable.reaches")}
              </span>
              {reached ? <StepLabel step={reached} /> : t("payoff.notUnlocked")}
            </p>
          )}
          {onPlan ? (
            // Stays in place once pressed, so the focus does too.
            <Button
              aria-disabled={planned || undefined}
              className="mt-1 aria-disabled:cursor-default aria-disabled:opacity-60"
              data-testid="hre-earnable-plan"
              onClick={planned ? undefined : onPlan}
              size="sm"
              variant="outline"
            >
              {t(planned ? "payoff.earnable.planned" : "payoff.earnable.plan")}
            </Button>
          ) : null}
        </div>
        <div className="space-y-1 sm:max-w-64">
          <Label htmlFor="hre-earnable-refills">
            {t("payoff.ready.refills")}
          </Label>
          <RefillSelect
            id="hre-earnable-refills"
            onChange={onRefillsChange}
            refills={refills}
            value={refill.key}
          />
        </div>
        <ul className="divide-y">
          {daily.sources.map((source) => (
            <PointsRow
              icon={
                source.id === "energy"
                  ? energyIconUrl
                  : gameModeTokenIcon(source.id)
              }
              key={source.id}
              label={
                source.id === "energy"
                  ? t("payoff.earnable.sources.energy")
                  : t(`tokens.modes.${source.id}`)
              }
              note={t(`payoff.earnable.amounts.${source.id}`, {
                amount: numbers.format(source.amount),
                rate: numbers.format(source.rate),
              })}
              points={source.points}
              testId={`hre-earnable-${source.id}`}
            />
          ))}
          <PointsRow
            icon={heroReleaseEventResourceIcon("points")}
            label={t("payoff.earnable.day")}
            note={t(
              sinceEntry
                ? "payoff.earnable.daysSinceEntry"
                : "payoff.earnable.days",
              { count: days, days: numbers.format(days) }
            )}
            points={daily.total}
            strong
            testId="hre-earnable-day"
          />
          {saved > 0 ? (
            <PointsRow
              icon={energyIconUrl}
              label={t("payoff.earnable.saved")}
              note={t("payoff.earnable.savedNote")}
              points={saved}
              testId="hre-earnable-saved"
            />
          ) : null}
        </ul>
        <HowToRead
          data-testid="hre-earnable-how"
          summary={t("payoff.earnable.howTitle")}
        >
          <ul className="list-disc space-y-1 pl-4">
            <li>{t("payoff.earnable.how.campaign")}</li>
            <li>{t("payoff.earnable.how.raid")}</li>
            <li>{t("payoff.earnable.how.arena")}</li>
            <li>{t("payoff.earnable.how.guildRaid")}</li>
            <li>{t("payoff.earnable.how.chains")}</li>
          </ul>
        </HowToRead>
      </CardContent>
    </Card>
  )
}

function PointsRow({
  icon,
  label,
  note,
  points,
  strong = false,
  testId,
}: {
  icon: string
  label: string
  note: string
  points: number
  strong?: boolean
  testId: string
}) {
  const numbers = useNumberFormat()
  return (
    <li
      className="flex items-start justify-between gap-3 py-2"
      data-testid={testId}
    >
      <span className="flex min-w-0 items-start gap-1.5">
        <EntityIcon alt="" className="shrink-0" size="icon" src={icon} />
        <span>
          <span className={strong ? "font-semibold" : "font-medium"}>
            {label}
          </span>
          <span className="block text-muted-foreground">{note}</span>
        </span>
      </span>
      <span
        className={
          strong
            ? "shrink-0 font-semibold tabular-nums"
            : "shrink-0 font-medium tabular-nums"
        }
      >
        {numbers.format(points)}
      </span>
    </li>
  )
}
