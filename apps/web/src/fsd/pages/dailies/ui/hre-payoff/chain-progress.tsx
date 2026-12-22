import { useTranslation } from "react-i18next"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"

import type {
  HrePayoffActions,
  HrePayoffEventProgress,
} from "@/features/hre-missions"
import type { HreChain } from "@/entities/hre-mission"
import { NumberStepper } from "@/shared/ui"

import { chainName, parseWhole } from "../../model/hre-payoff-view"

/** My progress: the missions done per chain, crates opened and currency held. */
export function ChainProgress({
  chains,
  crateCount,
  progress,
  actions,
  onChainStepped,
}: {
  chains: readonly HreChain[]
  crateCount: number
  progress: HrePayoffEventProgress
  actions: HrePayoffActions
  onChainStepped: (chain: HreChain) => void
}) {
  const { t } = useTranslation("hre")
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {t("payoff.progress.description")}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {chains.map((chain) => (
          <div className="space-y-1" key={chain.id}>
            <Label>{chainName(t, chain.id)}</Label>
            <NumberStepper
              data-testid={`hre-payoff-progress-${chain.id}`}
              labels={{
                value: chainName(t, chain.id),
                decrease: t("payoff.progress.decrease"),
                increase: t("payoff.progress.increase"),
              }}
              max={chain.missions.length}
              min={0}
              onChange={(done) => {
                actions.setChainDone(chain.id, done ?? 0)
                onChainStepped(chain)
              }}
              value={Math.min(
                progress.chains[chain.id] ?? 0,
                chain.missions.length
              )}
            />
          </div>
        ))}
        <div className="space-y-1">
          <Label>{t("payoff.progress.crates")}</Label>
          <NumberStepper
            data-testid="hre-payoff-progress-crates"
            labels={{
              value: t("payoff.progress.crates"),
              decrease: t("payoff.progress.decrease"),
              increase: t("payoff.progress.increase"),
            }}
            max={crateCount}
            min={0}
            onChange={(crates) => actions.setCrates(crates ?? 0)}
            value={Math.min(progress.crates, crateCount)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="hre-payoff-progress-currency">
            {t("payoff.progress.currency")}
          </Label>
          <Input
            data-testid="hre-payoff-progress-currency"
            id="hre-payoff-progress-currency"
            inputMode="numeric"
            min={0}
            onChange={(event) =>
              actions.setCurrency(parseWhole(event.target.value))
            }
            placeholder={t("payoff.progress.optional")}
            type="number"
            value={progress.currency ?? ""}
          />
        </div>
      </div>
    </div>
  )
}
