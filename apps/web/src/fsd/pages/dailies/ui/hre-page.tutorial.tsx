import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import type { Step } from "react-joyride"

import { useTourPageSteps } from "@/shared/tour"
import type { TourPageSteps } from "@/shared/tour"

type StepKey =
  | "switcher"
  | "header"
  | "tracker"
  | "allMissions"
  | "raids"
  | "suggestions"
  | "tokens"
  | "pace"
  | "payoff"
  | "needed"
  | "getReady"
  | "earnable"
  | "chains"
  | "today"
  | "progress"
  | "raidPoints"

/**
 * Joyride tour for Dailies > HRE: the event switcher, the event header, then (with an event) the
 * current mission and the suggestion rows under its first objective that has any, the pace and
 * the tokens needed on a running event, the campaign outlook, and the mission list, in the page's
 * order. The `has*` flags and `suggestionsTarget` gate steps whose targets are not rendered, since
 * react-joyride cannot recover from a target that never appears. Desktop points at the mission
 * list after the tracker; mobile at its "All missions" toggle, last, as the page orders it.
 * A 1.45 event (`payoff`) has its own steps: where it ends, Get ready before the start, Today while
 * it runs with the points per raid, the points per tier, the points estimate (once the energy rules load), the mission chains
 * before the start and My progress. Get ready is one line until its window opens.
 */
export function useHreTutorial({
  hasSwitcher = false,
  hasEvent,
  hasRaids = hasEvent,
  running,
  suggestionsTarget,
  hasTokens,
  payoff = null,
}: {
  /** The event switcher renders (the calendar has loaded). */
  hasSwitcher?: boolean
  hasEvent: boolean
  /** The raids section renders (an event that is not past). */
  hasRaids?: boolean
  running: boolean
  /** The test id of the first objective's suggestions, or null when no objective has any. */
  suggestionsTarget: string | null
  hasTokens: boolean
  /** The state of a shown 1.45 event, whose payoff layout replaces the tracker; else null. */
  payoff?: "running" | "upcoming" | "past" | null
}) {
  const { t } = useTranslation("dailies")

  const steps = useMemo<TourPageSteps>(() => {
    const step = (target: string, key: StepKey): Step => ({
      target: `[data-testid="${target}"]`,
      title: t(`tour.hre.steps.${key}.title`),
      content: t(`tour.hre.steps.${key}.content`),
    })
    const live = (keys: Step[]) => (running ? keys : [])
    const switcher = hasSwitcher ? [step("hre-event-switcher", "switcher")] : []
    const tracker = live([
      step("hre-tracker", "tracker"),
      ...(suggestionsTarget ? [step(suggestionsTarget, "suggestions")] : []),
    ])
    const side = hasEvent
      ? [
          ...live([step("hre-pace", "pace")]),
          ...(hasTokens ? [step("hre-tokens", "tokens")] : []),
          ...(hasRaids ? [step("hre-raids", "raids")] : []),
        ]
      : []

    if (payoff) {
      const payoffSteps = [
        ...switcher,
        step("hre-status", "header"),
        step("hre-payoff", "payoff"),
        ...(payoff === "upcoming"
          ? [
              {
                ...step("hre-get-ready", "getReady"),
                data: { optional: true },
              },
            ]
          : []),
        ...(payoff === "running"
          ? [
              step("hre-payoff-today", "today"),
              // Missing without power data to work the points out from.
              {
                ...step("hre-raid-points", "raidPoints"),
                data: { optional: true },
              },
            ]
          : []),
        step("hre-payoff-needed", "needed"),
        ...(payoff === "past"
          ? []
          : [
              {
                ...step("hre-earnable", "earnable"),
                data: { optional: true },
              },
            ]),
        ...(payoff === "upcoming" ? [step("hre-payoff-chains", "chains")] : []),
        ...(payoff === "running"
          ? [step("hre-payoff-progress-toggle", "progress")]
          : []),
      ]
      return { desktop: payoffSteps, mobile: payoffSteps }
    }

    return {
      desktop: [
        ...switcher,
        step("hre-status", "header"),
        ...tracker,
        ...(hasEvent ? [step("hre-mission-list", "allMissions")] : []),
        ...side,
      ],
      mobile: [
        ...switcher,
        step("hre-status", "header"),
        ...tracker,
        ...side,
        ...(hasEvent ? [step("hre-all-missions-toggle", "allMissions")] : []),
      ],
    }
  }, [
    t,
    hasSwitcher,
    hasEvent,
    hasRaids,
    running,
    suggestionsTarget,
    hasTokens,
    payoff,
  ])

  useTourPageSteps(steps)
}
