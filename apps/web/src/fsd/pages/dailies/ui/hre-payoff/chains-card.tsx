import { useTranslation } from "react-i18next"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { cn } from "@workspace/ui/lib/utils"

import type {
  HreChainEffects,
  HrePayoff,
  HreStep,
} from "@/entities/hre-mission"
import { useNumberFormat } from "@/shared/lib"

import { chainName } from "../../model/hre-payoff-view"
import { useChainTaskText } from "../../model/use-chain-task-text"
import { CurrencyAmount, StepLabel } from "./payoff-parts"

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
              <details>
                <summary className="cursor-pointer pointer-coarse:py-1.5">
                  <span className="inline-flex w-[calc(100%-1.25rem)] items-start justify-between gap-3 align-top">
                    <span className="min-w-0">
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
                          : ` · ${t(`payoff.chainsCard.${state}`)}`}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <CurrencyAmount amount={currency} factionId={factionId} />
                      {state === "needsHero" ? null : (
                        <span
                          className={cn(
                            "block tabular-nums",
                            state === "locked" || shards <= 0
                              ? "text-muted-foreground"
                              : "font-medium"
                          )}
                        >
                          {shards > 0
                            ? t("payoff.chainsCard.shards", {
                                count: shards,
                                shards: numbers.format(shards),
                              })
                            : t("payoff.chainsCard.noCrate")}
                        </span>
                      )}
                    </span>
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
        <p className="text-muted-foreground">{t("payoff.chainsCard.note")}</p>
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
      <dd className="text-muted-foreground tabular-nums">
        {t("payoff.chainsCard.total", {
          count: shards,
          shards: numbers.format(shards),
        })}
      </dd>
    </div>
  )
}
