import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import type { Step } from "react-joyride"

import type { RaidAccessFlags } from "@/entities/guild-raid/performance"
import { useTourPageSteps } from "@/shared/tour"

import type { PerformanceTab } from "../model/performance-context"

type ShellStep = "tabs" | "season" | "filters" | "access" | "refresh"
type TabStep =
  | "dmgTotals"
  | "dmgEncounters"
  | "dmgStats"
  | "dmgSpread"
  | "dmgHits"
  | "capture"
  | "lbTopN"
  | "lbCard"
  | "lbBar"
  | "loopsMetric"
  | "loopsScale"
  | "loopsCard"
  | "loopsSummary"

/**
 * The Guild Performance tour: the shell (tabs, season, filters, access, refresh), then the open tab's
 * steps. A step whose target can be missing at the caller's level (or before data loads) is optional,
 * so the tour skips it.
 */
export function useGuildPerformanceTutorial(
  tab: PerformanceTab,
  flags: RaidAccessFlags | null,
  canRefresh: boolean
) {
  const { t } = useTranslation("guildPerformance")

  const steps = useMemo(() => {
    const step = (
      target: string,
      key: ShellStep | TabStep,
      optional = false
    ): Step => ({
      target: `[data-testid="${target}"]`,
      title: t(`tour.${key}.title`),
      content: t(`tour.${key}.content`),
      ...(optional ? { data: { optional: true } } : {}),
    })
    const shell = [
      step("gp-tabs", "tabs"),
      step("gp-season", "season", true),
      step("gp-filters", "filters", true),
      step("gp-access", "access"),
      ...(canRefresh ? [step("gp-refresh", "refresh", true)] : []),
    ]
    const seesTotals = flags?.seesTotals ?? false
    const tabSteps: Record<
      PerformanceTab,
      { desktop: Step[]; mobile: Step[] }
    > = {
      damage: {
        desktop: [
          ...(seesTotals ? [step("gp-dmg-totals", "dmgTotals", true)] : []),
          step("gp-dmg-encounters", "dmgEncounters", true),
          step("gp-dmg-stats", "dmgStats", true),
          step("gp-dmg-spread", "dmgSpread", true),
          step("gp-dmg-hits", "dmgHits", true),
          step("gp-dmg-capture", "capture", true),
        ],
        mobile: [
          ...(seesTotals ? [step("gp-dmg-totals", "dmgTotals", true)] : []),
          step("gp-mobile-encounter-picker", "dmgEncounters", true),
          step("gp-dmg-stats", "dmgStats", true),
          step("gp-dmg-hits", "dmgHits", true),
        ],
      },
      leaderboard: {
        desktop: [
          step("gp-lb-topn", "lbTopN", true),
          step("gp-lb-card", "lbCard", true),
          step("gp-lb-bar", "lbBar", true),
        ],
        mobile: [
          step("gp-lb-topn", "lbTopN", true),
          step("gp-mobile-lb-jump", "lbCard", true),
          step("gp-lb-bar", "lbBar", true),
        ],
      },
      loops: {
        desktop: [
          step("gp-loops-metric", "loopsMetric", true),
          step("gp-loops-scale", "loopsScale", true),
          step("gp-loops-card", "loopsCard", true),
          step("gp-loops-summary", "loopsSummary", true),
        ],
        mobile: [
          step("gp-loops-metric", "loopsMetric", true),
          step("gp-loops-card", "loopsCard", true),
          step("gp-loops-summary", "loopsSummary", true),
        ],
      },
    }
    return {
      desktop: [...shell, ...tabSteps[tab].desktop],
      mobile: [...shell, ...tabSteps[tab].mobile],
    }
  }, [t, tab, flags, canRefresh])

  useTourPageSteps(steps)
}
