import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import type { Step } from "react-joyride"

import type { RaidAccessFlags } from "@/entities/guild-raid/performance"
import { useTourPageSteps } from "@/shared/tour"

import type { PerformanceTab } from "../model/performance-context"

type ShellStep = "season" | "filters" | "access" | "refresh"
type TabStep =
  | "dmgTotals"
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
  | "perfCharts"
  | "perfMember"
  | "perfBreakdown"
  | "perfPlayer"
  | "perfExclude"
  | "yourSeason"
  | "yourVsGuild"
  | "yourBestHits"
  | "tokensSettings"
  | "tokensTable"
  | "tokensBombs"
  | "tokensCards"
  | "readinessTiles"
  | "readinessTable"
  | "readinessHide"
  | "overviewBoss"
  | "overviewComps"
  | "historyChart"
  | "historyPlayer"
  | "historyTable"
  | "yourRightNow"
  | "yourGuildNow"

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
      step("gp-season", "season", true),
      step("gp-filters", "filters", true),
      step("gp-access", "access"),
      ...(canRefresh ? [step("gp-refresh", "refresh", true)] : []),
    ]
    const seesTotals = flags?.seesTotals ?? false
    const seesOthers = flags?.seesOthers ?? false
    // At Whole guild the charts, the breakdown and the toolbar's Player and Exclude; below it, the
    // member view's scale alone.
    const performance = seesOthers
      ? [
          step("performance-player-select", "perfPlayer", true),
          // Exclude players is a field of Filters.
          step("gp-filters", "perfExclude", true),
          step("performance-charts", "perfCharts", true),
          step("performance-breakdown", "perfBreakdown", true),
        ]
      : [step("performance-charts", "perfMember", true)]
    const yourOverview = [
      step("your-season", "yourSeason", true),
      step("your-right-now", "yourRightNow", true),
      // Only for a role that doesn't see the Overview.
      ...(seesTotals ? [step("your-guild-now", "yourGuildNow", true)] : []),
      step("your-vs-guild", "yourVsGuild", true),
      step("your-best-hits", "yourBestHits", true),
    ]
    const overview = (roster: string) => [
      step("overview-boss", "overviewBoss", true),
      ...(seesTotals ? [step("readiness-tiles", "readinessTiles", true)] : []),
      step("readiness-hide", "readinessHide", true),
      ...(seesOthers ? [step("overview-comps", "overviewComps", true)] : []),
      step(roster, "readinessTable", true),
    ]
    const history = [
      step("history-chart", "historyChart", true),
      ...(seesOthers ? [step("history-player", "historyPlayer", true)] : []),
      step("history-table", "historyTable", true),
    ]
    const tabSteps: Record<
      PerformanceTab,
      { desktop: Step[]; mobile: Step[] }
    > = {
      damage: {
        desktop: [
          ...(seesTotals ? [step("gp-dmg-totals", "dmgTotals", true)] : []),
          step("gp-dmg-stats", "dmgStats", true),
          step("gp-dmg-spread", "dmgSpread", true),
          step("gp-dmg-hits", "dmgHits", true),
          step("gp-dmg-capture", "capture", true),
        ],
        mobile: [
          ...(seesTotals ? [step("gp-dmg-totals", "dmgTotals", true)] : []),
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
      yourOverview: { desktop: yourOverview, mobile: yourOverview },
      overview: {
        desktop: overview("readiness-table"),
        mobile: overview("readiness-list"),
      },
      history: { desktop: history, mobile: history },
      tokens: {
        desktop: [
          step("gp-settings", "tokensSettings", true),
          step("tokens-table", "tokensTable", true),
          step("tokens-bombs", "tokensBombs", true),
        ],
        mobile: [
          step("gp-settings", "tokensSettings", true),
          step("tokens-cards", "tokensCards", true),
        ],
      },
      performance: { desktop: performance, mobile: performance },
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
