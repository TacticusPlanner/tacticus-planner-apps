import { useTranslation } from "react-i18next"

import { numberFormat } from "@/shared/lib"

import type { RunForecast } from "../lib/run-forecast"

/**
 * "3 chests past Two blue stars (+75 shards)": what a run's planned plays add once every reward
 * step is reached (spec: run forecast, past the last step). `null` while a step is still missing
 * or when nothing comes after the last step.
 */
export function usePastLastStepText(): (
  past: RunForecast["pastLastStep"]
) => string | null {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  return (past) => {
    if (!past || (past.chests <= 0 && past.shards <= 0)) return null
    return t("tokenPlan.forecast.pastLastStep", {
      count: past.chests,
      chests: number.format(past.chests),
      shards: number.format(past.shards),
      step: t("outlook.steps.twoBlueStars"),
    })
  }
}
