import { useTranslation } from "react-i18next"
import { heroReleaseChestIcon } from "@workspace/game-catalog"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"

import type { HrePayoffEventProgress } from "@/features/hre-missions"
import type { HreChain, HrePayoffRules } from "@/entities/hre-mission"
import { useTaskText } from "@/widgets/event-rewards"
import { useNumberFormat } from "@/shared/lib"
import { EntityIcon } from "@/shared/ui"

import {
  chainName,
  chainNextMission,
  nextCrate,
} from "../../model/hre-payoff-view"
import { CurrencyAmount } from "./payoff-parts"

/** The next crate and each playable chain's next mission, each with its button to tick it off. */
export function TodayCard({
  chains,
  chests,
  progress,
  heroName,
  factionId,
  onMissionDone,
  onCrateOpened,
}: {
  /** The chains the player can play now. */
  chains: readonly HreChain[]
  chests: HrePayoffRules["chests"]
  progress: HrePayoffEventProgress
  heroName: string
  factionId: string | null
  onMissionDone: (chain: HreChain, mission: number, currency: number) => void
  onCrateOpened: (crate: { number: number; cost: number }) => void
}) {
  const { t } = useTranslation("hre")
  const numbers = useNumberFormat()
  const text = useTaskText()
  const crate = nextCrate(chests, progress.crates, progress.currency)
  const taskText = (task: HreChain["missions"][number]["tasks"][number]) =>
    text
      .task({
        taskId: task.name,
        target: task.target,
        parameters: task.parameters,
      })
      .replaceAll("{[HERO_NAME]}", heroName)
  return (
    <Card data-testid="hre-payoff-today">
      <CardHeader>
        <CardTitle>{t("payoff.today.title")}</CardTitle>
        <CardDescription>{t("payoff.today.description")}</CardDescription>
      </CardHeader>
      <CardContent className="text-sm">
        <ul className="divide-y">
          <li
            className="flex items-center gap-3 pb-3"
            data-testid="hre-payoff-next-crate"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 font-medium">
                <EntityIcon
                  alt=""
                  className="shrink-0"
                  size="icon"
                  src={heroReleaseChestIcon(factionId ?? undefined)}
                />
                {t("payoff.today.crate")}
              </div>
              {crate ? (
                <p className="text-muted-foreground">
                  {t("payoff.today.crateValue", {
                    number: numbers.format(crate.number),
                    cost: numbers.format(crate.cost),
                    shards: numbers.format(crate.shards),
                  })}{" "}
                  {crate.missing === null
                    ? null
                    : crate.missing === 0
                      ? t("payoff.today.crateReady")
                      : t("payoff.today.crateMissing", {
                          currency: numbers.format(crate.missing),
                        })}
                </p>
              ) : (
                <p className="text-muted-foreground">
                  {t("payoff.today.allCrates")}
                </p>
              )}
            </div>
            {crate ? (
              <Button
                aria-label={t("payoff.today.markCrateOpened", {
                  number: numbers.format(crate.number),
                })}
                data-testid="hre-payoff-crate-opened"
                onClick={() => onCrateOpened(crate)}
                size="sm"
                variant="outline"
              >
                {t("payoff.today.markOpened")}
              </Button>
            ) : null}
          </li>
          {chains.map((chain) => {
            const done = progress.chains[chain.id] ?? 0
            const next = chainNextMission(chain, done)
            return (
              <li
                className="flex items-center gap-3 py-3 last:pb-0"
                data-testid={`hre-payoff-chain-${chain.id}`}
                key={chain.id}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-medium">
                      {chainName(t, chain.id)}
                    </span>
                    <span className="text-muted-foreground tabular-nums">
                      {t("payoff.today.chainDone", {
                        done: numbers.format(
                          Math.min(done, chain.missions.length)
                        ),
                        total: numbers.format(chain.missions.length),
                      })}
                    </span>
                  </div>
                  {next ? (
                    <div className="text-muted-foreground">
                      {next.mission.tasks.map((task, index) => (
                        <span className="block" key={index}>
                          {taskText(task)}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground">
                      {t("payoff.today.chainComplete")}
                    </p>
                  )}
                </div>
                {next ? (
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <CurrencyAmount
                      amount={next.mission.currency}
                      factionId={factionId}
                    />
                    <Button
                      aria-label={t("payoff.today.markMissionDone", {
                        chain: chainName(t, chain.id),
                        number: numbers.format(next.number),
                      })}
                      data-testid={`hre-payoff-chain-${chain.id}-done`}
                      onClick={() =>
                        onMissionDone(chain, next.number, next.mission.currency)
                      }
                      size="sm"
                      variant="outline"
                    >
                      {t("payoff.today.markDone")}
                    </Button>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}
