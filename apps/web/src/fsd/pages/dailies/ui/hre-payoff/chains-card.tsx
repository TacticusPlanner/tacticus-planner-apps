import { useTranslation } from "react-i18next"
import { ChevronRight } from "lucide-react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"

import type {
  HreChainEffects,
  HrePayoff,
  HreStep,
} from "@/entities/hre-mission"
import { useNumberFormat } from "@/shared/lib"
import { HowToRead } from "@/shared/ui"

import { chainName } from "../../model/hre-payoff-view"
import { useChainTaskText } from "../../model/use-chain-task-text"
import { CurrencyAmount, ShardsAmount, StepLabel } from "./payoff-parts"

/**
 * The event's mission chains before it starts: where the plan ends with and without them, and each
 * chain's missions, currency and the shards it adds. A pass chain the spend doesn't buy shows what it
 * would add.
 */
export function ChainsCard({
  effects,
  payoff,
  heroName,
  factionId,
}: {
  effects: HreChainEffects
  /** The payoff with the chains. */
  payoff: HrePayoff
  heroName: string
  factionId: string | null
}) {
  const { t } = useTranslation("hre")
  const numbers = useNumberFormat()
  const taskText = useChainTaskText(heroName)
  return (
    <Card data-testid="hre-payoff-chains">
      <CardHeader>
        <CardTitle>{t("payoff.chainsCard.title")}</CardTitle>
        <CardDescription>{t("payoff.chainsCard.description")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <dl className="grid grid-cols-2 gap-3">
          <Outcome
            label={t("payoff.chainsCard.with")}
            reached={payoff.reached}
            shards={payoff.shards}
            testId="hre-payoff-chains-with"
          />
          <Outcome
            label={t("payoff.chainsCard.without")}
            reached={effects.without.reached}
            shards={effects.without.shards}
            testId="hre-payoff-chains-without"
          />
        </dl>
        <ul className="divide-y">
          {effects.chains.map(({ chain, currency, state, shards }) => (
            <li
              className="py-2"
              data-state={state}
              data-testid={`hre-payoff-chain-plan-${chain.id}`}
              key={chain.id}
            >
              <details className="group">
                <summary className="flex cursor-pointer list-none items-start gap-1.5 rounded-md interactive-surface pointer-coarse:py-1.5 [&::-webkit-details-marker]:hidden">
                  <ChevronRight
                    aria-hidden="true"
                    className="mt-0.5 size-icon-sm shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">
                      {chainName(t, chain.id)}
                    </span>
                    <span className="block text-muted-foreground">
                      {t("payoff.chainsCard.missions", {
                        count: chain.missions.length,
                        missions: numbers.format(chain.missions.length),
                      })}
                      {state === "counted"
                        ? null
                        : ` · ${t(`payoff.chainsCard.${state}`, {
                            week: numbers.format(chain.week ?? 1),
                          })}`}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end">
                    <CurrencyAmount amount={currency} factionId={factionId} />
                    {state === "needsHero" ? null : (
                      <span
                        className={
                          state === "locked" || shards <= 0
                            ? "text-muted-foreground"
                            : "font-medium"
                        }
                      >
                        {shards > 0 ? (
                          <ShardsAmount
                            text={`+${numbers.format(shards)}`}
                            words={t("payoff.chainsCard.shards", {
                              count: shards,
                              shards: numbers.format(shards),
                            })}
                          />
                        ) : (
                          t("payoff.chainsCard.noCrate")
                        )}
                      </span>
                    )}
                  </span>
                </summary>
                <ol className="mt-2 space-y-1.5">
                  {chain.missions.map((mission, index) => (
                    <li className="flex justify-between gap-3" key={index}>
                      <span className="flex min-w-0 gap-2">
                        <span className="text-muted-foreground tabular-nums">
                          {numbers.format(index + 1)}.
                        </span>
                        <span>
                          {mission.tasks.map((task, taskIndex) => (
                            <span className="block" key={taskIndex}>
                              {taskText(task)}
                            </span>
                          ))}
                        </span>
                      </span>
                      <CurrencyAmount
                        amount={mission.currency}
                        factionId={factionId}
                      />
                    </li>
                  ))}
                </ol>
              </details>
            </li>
          ))}
        </ul>
        <HowToRead
          data-testid="hre-payoff-chains-how"
          summary={t("payoff.howTitle")}
        >
          <p>{t("payoff.chainsCard.note")}</p>
        </HowToRead>
      </CardContent>
    </Card>
  )
}

function Outcome({
  label,
  reached,
  shards,
  testId,
}: {
  label: string
  reached: HreStep | null
  shards: number
  testId: string
}) {
  const { t } = useTranslation("hre")
  const numbers = useNumberFormat()
  return (
    <div className="space-y-0.5" data-testid={testId}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">
        {reached ? <StepLabel step={reached} /> : t("payoff.notUnlocked")}
      </dd>
      <dd className="text-muted-foreground">
        <ShardsAmount
          text={numbers.format(shards)}
          words={t("payoff.chainsCard.total", {
            count: shards,
            shards: numbers.format(shards),
          })}
        />
      </dd>
    </div>
  )
}
