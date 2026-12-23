import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Coins, TriangleAlert } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { legendaryEventResourceIcon } from "@workspace/game-catalog"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { Progress } from "@workspace/ui/components/progress"
import { cn } from "@workspace/ui/lib/utils"

import { ASCENSION_STEP_PROGRESSION } from "@/entities/legendary-event"
import type { AscensionStep } from "@/entities/legendary-event"
import { CompactProgression, EntityIcon } from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

import type { RunForecast } from "../lib/run-forecast"
import { usePastLastStepText } from "../model/use-past-last-step-text"
import type { OpenTeamsHandler } from "./next-token-card"

const tokensIcon = legendaryEventResourceIcon("tokens")
const pointsIcon = legendaryEventResourceIcon("points")
const chestsIcon = legendaryEventResourceIcon("chests")
const shardsIcon = legendaryEventResourceIcon("shards")

/** A line with a lucide glyph where the game has none. */
function GlyphLine({
  icon: Icon,
  children,
  testId,
}: {
  icon: LucideIcon
  children: ReactNode
  testId?: string
}) {
  return (
    <li className="flex items-center gap-1.5" data-testid={testId}>
      <Icon
        aria-hidden="true"
        className="size-icon shrink-0 text-muted-foreground"
      />
      <span className="min-w-0">{children}</span>
    </li>
  )
}

/** The event's own currency, or a generic coin where the game files have no icon for it. */
export function CurrencyIcon({ src }: { src: string | undefined }) {
  return src === undefined ? (
    <Coins
      aria-hidden="true"
      className="size-icon shrink-0 text-muted-foreground"
    />
  ) : (
    <EntityIcon alt="" className="shrink-0" size="icon" src={src} />
  )
}

/** One figure as a tile: the game's icon, the number large, what it adds, and its name. */
function FigureTile({
  stat,
  icon,
  value,
  gain,
  label,
  name,
  className,
  children,
}: {
  stat: string
  icon: string
  value: string
  /** What the run adds ("+4,282"), beside the number. */
  gain?: string | null
  /** The short name under the number. */
  label: string
  /** The figure's full name, for screen readers. */
  name: string
  className?: string
  children?: ReactNode
}) {
  return (
    <li
      className={cn(
        "flex min-w-0 flex-col gap-0.5 rounded-lg bg-muted/50 px-3 py-2",
        className
      )}
      data-stat={stat}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <EntityIcon alt="" className="shrink-0" size="icon" src={icon} />
        <span className="sr-only">{name}</span>
        <span className="text-lg font-semibold tabular-nums">{value}</span>
        {gain ? (
          <span className="text-sm text-(--chart-2) tabular-nums">{gain}</span>
        ) : null}
      </span>
      <span className="text-xs text-muted-foreground">{label}</span>
      {children}
    </li>
  )
}

/** The run's figures as tiles (feedback Dec 10, Plan tab A): tokens planned of the supply with a
 *  bar and where they come from, then points, shards and chests at the end of the run with what
 *  the run adds. A finished run has no tokens tile. */
function RunTiles({ run }: { run: RunForecast }) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const done = run.state === "done"
  const gain = (value: number) =>
    done || value <= 0
      ? null
      : t("tokenPlan.forecast.gain", { value: number.format(value) })
  const { supply } = run
  const split =
    supply.ad > 0 || supply.bonusDelivery > 0
      ? supply.bonusDelivery > 0
        ? t("tokenPlan.forecast.splitBonus", {
            free: supply.free,
            ad: supply.ad,
            bonus: supply.bonusDelivery,
          })
        : t("tokenPlan.forecast.split", { free: supply.free, ad: supply.ad })
      : null
  const tokenNotes = [
    split,
    run.tokensLeftOver > 0
      ? t("tokenPlan.forecast.leftOver", { count: run.tokensLeftOver })
      : null,
  ].filter((part) => part !== null)
  return (
    <ul
      className="grid min-w-0 grid-cols-2 gap-1.5"
      data-testid="run-forecast-summary"
    >
      {done ? null : (
        <FigureTile
          className="col-span-2"
          icon={tokensIcon}
          label={t("tokenPlan.forecast.tokensPlanned", {
            count: run.supply.total,
            total: number.format(run.supply.total),
          })}
          name={t("tokenPlan.forecast.summary.tokens")}
          stat="tokens"
          value={number.format(run.tokensUsed)}
        >
          <Progress
            aria-hidden="true"
            className="mt-1 h-1.5"
            max={Math.max(run.supply.total, 1)}
            value={run.tokensUsed}
          />
          {tokenNotes.length > 0 || supply.adTodayPending ? (
            <span
              className="text-xs text-muted-foreground"
              data-testid="run-forecast-tokens"
            >
              {tokenNotes.join(" · ")}
              {supply.adTodayPending ? (
                <span className="block" data-testid="run-forecast-ad-today">
                  {t("tokenPlan.forecast.adToday")}
                </span>
              ) : null}
            </span>
          ) : null}
        </FigureTile>
      )}
      <FigureTile
        gain={gain(run.pointsEarned)}
        icon={pointsIcon}
        label={t("tokenPlan.forecast.summaryShort.points")}
        name={t("tokenPlan.forecast.summary.points")}
        stat="points"
        value={number.format(run.endingPoints)}
      />
      <FigureTile
        icon={shardsIcon}
        label={t("tokenPlan.forecast.summaryShort.shards")}
        name={t("tokenPlan.forecast.summary.shards")}
        stat="shards"
        value={number.format(run.endingShards)}
      />
      <FigureTile
        gain={gain(run.chestsOpened)}
        icon={chestsIcon}
        label={t("tokenPlan.forecast.summaryShort.chests")}
        name={t("tokenPlan.forecast.summary.chests")}
        stat="chests"
        value={number.format(run.chestsClaimed)}
      />
    </ul>
  )
}

/** A reward step as a gold chip: its rarity and stars. */
function StepChip({ step }: { step: AscensionStep }) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <Badge
      className="gap-1 bg-gold/15 text-foreground"
      data-step={step}
      data-testid="run-forecast-step-reached"
      variant="secondary"
    >
      <CompactProgression value={ASCENSION_STEP_PROGRESSION[step]} />
      <span className="sr-only">{t(`outlook.steps.${step}`)}</span>
    </Badge>
  )
}

/** What the tiles don't show: the steps reached as gold chips and the next one with the shards
 *  it misses, the currency the run earns, and the Oh So Close hint. */
function RunFacts({
  run,
  currencyIcon,
}: {
  run: RunForecast
  currencyIcon: string | undefined
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const pastText = usePastLastStepText()
  const number = numberFormat(i18n.language)
  const past = pastText(run.pastLastStep)
  const next =
    run.next.step === "fullyAscended"
      ? past
        ? `${t("tokenPlan.forecast.allSteps")} · ${past}`
        : t("tokenPlan.forecast.allSteps")
      : t("tokenPlan.forecast.next", {
          step: t(`outlook.steps.${run.next.step}`),
          shards: number.format(run.shardsMissing),
        })
  return (
    <div className="flex min-w-0 flex-col gap-1.5 text-sm">
      <div
        className="flex min-w-0 flex-wrap items-center gap-1.5"
        data-testid="run-forecast-step"
      >
        {run.stepsReached.map((step) => (
          <StepChip key={step} step={step} />
        ))}
        <span className="inline-flex min-w-0 items-center gap-1 text-muted-foreground">
          <EntityIcon
            alt=""
            className="shrink-0"
            size="icon"
            src={shardsIcon}
          />
          {next}
        </span>
      </div>
      <ul className="flex flex-col gap-0.5">
        <li
          className="flex items-center gap-1.5"
          data-testid="run-forecast-gain-currency"
        >
          <CurrencyIcon src={currencyIcon} />
          <span className="min-w-0">
            {t("tokenPlan.forecast.gainCurrency", {
              earned: number.format(run.currencyEarned),
              currency: number.format(run.endingCurrency),
            })}
          </span>
        </li>
        {run.ohSoClose ? (
          <GlyphLine icon={TriangleAlert} testId="run-forecast-oh-so-close">
            {t("tokenPlan.forecast.ohSoClose", {
              shards: run.ohSoClose.shards,
              blackstone: number.format(run.ohSoClose.blackstone),
            })}
          </GlyphLine>
        ) : null}
      </ul>
    </div>
  )
}

/** Tokens with nothing to play as a warning with one way forward (the Plan tab's section). */
export function LeftoverCallout({
  tokens,
  laneId,
  onOpenTeams,
}: {
  tokens: number
  laneId: Parameters<OpenTeamsHandler>[0] | null
  onOpenTeams: OpenTeamsHandler | undefined
}) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <div
      className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-warning px-3 py-2 text-sm text-warning-foreground"
      data-testid="run-forecast-leftover"
    >
      <TriangleAlert aria-hidden="true" className="size-icon shrink-0" />
      <span className="min-w-0 flex-1">
        {t("tokenPlan.forecast.leftover", { count: tokens })}
      </span>
      {laneId && onOpenTeams ? (
        <Button
          data-lane={laneId}
          data-testid="run-forecast-leftover-open"
          onClick={() => onOpenTeams(laneId)}
          size="sm"
          type="button"
          variant="outline"
        >
          {t("tokenPlan.forecast.goToTeams")}
        </Button>
      ) : null}
    </div>
  )
}

/** One run of the forecast (feedback Dec 10, Plan tab A): its title, the
 *  figure tiles, the steps and currency, then what the caller adds (goals, gap, inputs). The run
 *  the section opens on is outlined on desktop; a phone shows one run with no box of its own. */
export function SectionRun({
  run,
  title,
  isMobile,
  highlight,
  currencyIcon,
  children,
}: {
  run: RunForecast
  title: ReactNode
  isMobile: boolean
  highlight: boolean
  currencyIcon: string | undefined
  children?: ReactNode
}) {
  return (
    <li
      className={cn(
        "flex min-w-0 flex-col gap-2.5 rounded-lg",
        // On a phone the run switch shows one run: no box inside the card.
        isMobile ? null : "border p-3",
        highlight && "border-primary bg-primary/5"
      )}
      data-highlight={highlight ? "true" : undefined}
      data-run={run.run}
      data-testid="run-forecast-run"
    >
      {title}
      <RunTiles run={run} />
      {run.state === "done" ? null : (
        <RunFacts currencyIcon={currencyIcon} run={run} />
      )}
      {children}
    </li>
  )
}
