import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import {
  heroReleaseCurrencyIcon,
  heroReleaseEventResourceIcon,
} from "@workspace/game-catalog"
import type { Progression } from "@workspace/game-domain"

import { hreStepProgression } from "@/entities/hre-mission"
import type { HreStep } from "@/entities/hre-mission"
import { useNumberFormat } from "@/shared/lib"
import { CompactProgression, EntityIcon } from "@/shared/ui"

/** A tier as the game draws it (rarity and stars) and its name. */
export function StepLabel({ step }: { step: HreStep }) {
  const { t } = useTranslation("hre")
  const progression = hreStepProgression(step.id)
  const name = t(`pace.steps.${step.id}`)
  if (!progression) return <>{name}</>
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className="inline-flex">
        <CompactProgression value={progression as Progression} />
      </span>
      {name}
    </span>
  )
}

/** An amount of event currency: the event's icon and the number, or the number with the word for an
 *  event the game ships no icon for. */
export function CurrencyAmount({
  amount,
  factionId,
}: {
  amount: number
  factionId: string | null
}) {
  const { t } = useTranslation("hre")
  const format = useNumberFormat()
  const icon = factionId ? heroReleaseCurrencyIcon(factionId) : undefined
  const words = t("payoff.currencyAmount", { currency: format.format(amount) })
  return (
    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap tabular-nums">
      {icon ? (
        <>
          <EntityIcon alt="" size="icon" src={icon} />
          <span aria-hidden="true">{format.format(amount)}</span>
          <span className="sr-only">{words}</span>
        </>
      ) : (
        words
      )}
    </span>
  )
}

/** An amount of the hero's shards: the shard icon and the number (`text`), with the words for a
 *  screen reader. */
export function ShardsAmount({ text, words }: { text: string; words: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap tabular-nums">
      <EntityIcon
        alt=""
        size="icon"
        src={heroReleaseEventResourceIcon("shards")}
      />
      <span aria-hidden="true">{text}</span>
      <span className="sr-only">{words}</span>
    </span>
  )
}

/** One line of a card's figures: an icon and a label, then its value. */
export function PayoffRow({
  label,
  icon,
  testId,
  children,
}: {
  label: string
  icon?: string
  testId: string
  children: ReactNode
}) {
  return (
    <div className="grid gap-0.5 sm:grid-cols-[7rem_1fr]" data-testid={testId}>
      <dt className="flex items-center gap-1.5 text-muted-foreground">
        {icon ? (
          <EntityIcon alt="" className="shrink-0" size="icon" src={icon} />
        ) : null}
        {label}
      </dt>
      <dd>{children}</dd>
    </div>
  )
}
