import { useTranslation } from "react-i18next"

import type { PlanCloser } from "../../model/plan-wizard/plan-closers"
import type { CloseTargetWays } from "../../model/plan-wizard/use-close-target"
import { numberFormat } from "@/shared/lib"

/** The ways to finish a chosen target that every upgrade leaves a little short (spec: ways to finish
 *  a close target), each with the points it adds. */
export function CloseTarget({ close }: { close: CloseTargetWays | null }) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  if (!close) return null
  const { step, short, closers } = close
  const label = (closer: PlanCloser) => {
    switch (closer.kind) {
      case "missions":
        return t("planWizard.target.close.missions", { count: closer.count })
      case "tokens":
        return t("planWizard.target.close.tokens", { count: closer.count })
      case "battle":
        return t("planWizard.target.close.battle", {
          lane: t(`lanes.${closer.laneId}`),
          battle: closer.battle,
        })
    }
  }
  return (
    <section
      className="flex flex-col gap-1 rounded-xl border p-3 text-sm"
      data-testid="plan-wizard-close"
    >
      <h3 className="font-medium">
        {t("planWizard.target.close.title", {
          points: number.format(short),
          step: t(`outlook.steps.${step}`),
        })}
      </h3>
      <ul className="flex flex-col gap-1">
        {closers.map((closer) => (
          <li
            className="flex items-baseline justify-between gap-3"
            data-kind={closer.kind}
            key={
              closer.kind === "battle" ? `battle-${closer.laneId}` : closer.kind
            }
          >
            <span>{label(closer)}</span>
            <span className="shrink-0 text-muted-foreground tabular-nums">
              {t("planWizard.target.close.gain", {
                points: number.format(closer.points),
              })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
