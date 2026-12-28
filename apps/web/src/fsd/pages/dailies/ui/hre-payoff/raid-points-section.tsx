import { useTranslation } from "react-i18next"
import { heroReleaseEventResourceIcon } from "@workspace/game-catalog"

import {
  EventFarmSection,
  EventLocationsSection,
  RaidState,
} from "@/features/daily-raids"
import type {
  HseListView,
  RaidLocationTarget,
  todayQuickFilterOptions,
} from "@/features/daily-raids"
import type { HreCampaignScoring } from "@/entities/hre-mission"
import { HowToRead } from "@/shared/ui"

import { ByHandSection } from "./by-hand-section"
import { useHreBattlePoints } from "../../model/use-hre-battle-points"

/**
 * The raids of a running 1.45 event with the points each pays: the HSE raid list
 * scored by the HRE's campaign points. The battles that feed the player's goals, or with "Ignore
 * goals" every battle they can raid ("Ignore progress": every battle, reached or not), each with its skulls, points per raid and points per energy.
 */
export function RaidPointsSection({
  scoring,
  projectId,
  view,
  quickFilters,
  onShowLocation,
}: {
  scoring: HreCampaignScoring | null
  projectId?: string
  view: HseListView
  quickFilters: ReturnType<typeof todayQuickFilterOptions>
  /** Makes each battle's name open its enemies; stable, as the farm list is memoised. */
  onShowLocation: (target: RaidLocationTarget) => void
}) {
  const { t } = useTranslation("hre")
  const state = useHreBattlePoints(scoring)
  if (state.status === "unavailable") return null
  const list = {
    idPrefix: "hre",
    onShowLocation,
    order: view.order,
    pointsIcon: heroReleaseEventResourceIcon("points"),
    quickFilters,
    stacked: true,
    title: t("payoff.raids.title"),
  } as const
  return (
    <div className="space-y-3" data-testid="hre-raid-points">
      {state.status === "loading" ? (
        <RaidState state="loading" />
      ) : view.ignoreGoals ? (
        <EventLocationsSection
          {...list}
          ignoreProgress={view.ignoreProgress}
          note={t(
            view.ignoreProgress
              ? `payoff.raids.noteIgnoreProgress.${view.order}`
              : `payoff.raids.noteIgnoreGoals.${view.order}`
          )}
          rule={state.points}
        />
      ) : (
        <EventFarmSection
          {...list}
          note={t(`payoff.raids.note.${view.order}`)}
          projectId={projectId}
          rule={state.points}
        />
      )}
      <HowToRead
        data-testid="hre-raid-points-how"
        summary={t("payoff.raids.howTitle")}
      >
        <ul className="list-disc space-y-1 pl-4">
          <li>{t("payoff.raids.how.points")}</li>
          <li>{t("payoff.raids.how.skulls")}</li>
          <li>{t("payoff.raids.how.team")}</li>
          <li>{t("payoff.raids.how.lightning")}</li>
          <li>{t("payoff.raids.how.range")}</li>
        </ul>
      </HowToRead>
      {state.status === "ready" && scoring ? (
        <ByHandSection
          onShowLocation={onShowLocation}
          raids={state.points}
          rosterAt={state.rosterAt}
          scoring={scoring}
        />
      ) : null}
    </div>
  )
}
