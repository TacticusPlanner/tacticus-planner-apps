import type { TFunction } from "i18next"

import {
  daysUntil,
  formatEstimateDate,
  localToday,
  numberFormat,
} from "@/shared/lib"

/** A targeted project's deadline fit count (project-deadline-fit). */
export type FitCountSummary = {
  fit: number
  total: number
  notEstimated: number
  allDone: boolean
}

/** A project's completion outlook (plan-completion-outlook). */
export type CompletionSummary = {
  completionDate: string | null
  unestimatedGoalCount: number
}

const notEstimatedText = (t: TFunction, count: number): string | null =>
  count > 0 ? t("goals.deadlineFit.header.notEstimated", { count }) : null

const joinFacts = (t: TFunction, facts: (string | null)[]): string =>
  facts
    .filter((fact): fact is string => Boolean(fact))
    .join(t("goals.deadlineFit.header.separator"))

/** "2 of 4 fit" (with "· 1 not estimated" when any are, as the Goals header has it, so "0 of 0
 *  fit" never hides an unestimated goal), or "All N done" once every goal is done and estimated. */
export function fitCountText(t: TFunction, summary: FitCountSummary): string {
  const count =
    summary.allDone && summary.notEstimated === 0
      ? t("goals.deadlineFit.header.allDone", { count: summary.total })
      : t("goals.deadlineFit.header.count", summary)
  return joinFacts(t, [count, notEstimatedText(t, summary.notEstimated)])
}

/** "Done by Dec 26 (in 19 days)", or "(today)": the calendar days Insights' outlook counts too. */
function doneByText(
  t: TFunction,
  completionDate: string,
  dateLocale: string,
  today: Date
): string {
  const date = formatEstimateDate(completionDate, dateLocale)
  const count = daysUntil(completionDate, today)
  return count === 0
    ? t("goals.project.completionSummaryToday", { date })
    : t("goals.project.completionSummaryIn", { date, count })
}

/** "Done by Dec 26 (in 19 days)" (or "No date"), then "· N not estimated" unless `withUnestimated`
 *  is false (Home's row, where the fit count beside it already says so). */
export function completionText(
  t: TFunction,
  { completionDate, unestimatedGoalCount }: CompletionSummary,
  dateLocale: string,
  {
    withUnestimated = true,
    today = localToday(),
  }: { withUnestimated?: boolean; today?: Date } = {}
): string {
  return joinFacts(t, [
    completionDate
      ? doneByText(t, completionDate, dateLocale, today)
      : t("goals.project.noDate"),
    withUnestimated ? notEstimatedText(t, unestimatedGoalCount) : null,
  ])
}

/** A project's energy and upgrades left from the one global run (project-management). */
export type ProjectRemainingSummary = {
  energy: number
  upgrades: number
}

/** "12,400 energy · 86 upgrades to farm", leaving out a zero, or "Nothing left to farm". */
export function remainingText(
  t: TFunction,
  { energy, upgrades }: ProjectRemainingSummary,
  locale: string | undefined
): string {
  if (energy <= 0 && upgrades <= 0) return t("goals.project.remaining.none")
  const format = numberFormat(locale)
  return joinFacts(t, [
    energy > 0
      ? t("goals.project.remaining.energy", { energy: format.format(energy) })
      : null,
    upgrades > 0
      ? t("goals.project.remaining.upgrades", {
          count: upgrades,
          value: format.format(upgrades),
        })
      : null,
  ])
}

/** Home's one-line project facts, most useful first so a narrow row truncates the least useful:
 *  the fit count, "Done by", then the goal count (its units show as portraits beside it). */
export function homeProjectFactsText(
  t: TFunction,
  {
    goals,
    fit,
    completion,
    dateLocale,
    today,
  }: {
    goals: number
    fit: FitCountSummary | null
    completion: CompletionSummary | null
    dateLocale: string
    today?: Date
  }
): string {
  return joinFacts(t, [
    fit ? fitCountText(t, fit) : null,
    completion && goals > 0
      ? completionText(t, completion, dateLocale, {
          withUnestimated: !fit,
          today,
        })
      : null,
    t("goals.project.goalCount", { count: goals }),
  ])
}
