import type { BattleId } from "@workspace/game-domain"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import {
  FilteredOutNotice,
  MaterialDetailsProvider,
  TODAY_PLAN_ID,
  useRaidGrouping,
  useRaidSort,
} from "@/features/daily-raids"
import { lastDailyResetAt } from "@/entities/player-data-override"
import { LockedNodesOf } from "@/features/goal-planning"
import type { DailyRaidsViewModel } from "@/features/daily-raids"
import {
  CampaignBattleDialogHost,
  useCampaignBattleDialog,
} from "@/widgets/battle-preview"
import { WithEventRewardFormat } from "@/widgets/event-rewards"
import { MINUTE_MS, useNow } from "@/shared/lib"

import { useTodayShopRecommendations } from "../../model/today-shop-recommendations"
import { TodayShops } from "../today-shops"
import { shopsGlanceOf } from "../../model/today/shops-glance"
import { TodayBonusCard } from "./today-bonus-card"
import { TodayGlance } from "./today-glance"
import { TodayOnslaughtCard } from "./today-onslaught-card"
import { TodayPlanCard } from "./today-plan-card"
import {
  BONUS_LIMIT,
  BONUS_STEP,
  buildTodayView,
  planAreaRaidCount,
} from "../../model/today/today-view-model"
import { TodaysAttemptsCard } from "./todays-attempts-card"
import { usePlanAreaHold } from "./use-plan-area-hold"

/**
 * Today as a dashboard: glance tiles, then a grid of cards whose track count follows the page
 * content's own width (container queries), so an open or collapsed section menu needs no measuring.
 * Four tracks: the plan spans two, then a Bonus raids / Shops stack and an Onslaught / attempts
 * stack. Two tracks: the plan, then the two stacks side by side. One track: everything stacked.
 * DOM order is each column top to bottom, columns left to right, so focus follows what is on screen
 * at every track count. When a sync changes the plan, the cards below it stay where they are on
 * screen (`usePlanAreaHold`).
 */
export function TodayDashboard({
  raids,
  onCantRaid,
}: {
  raids: DailyRaidsViewModel
  /** "Can't raid this?" on a planned location: opens the battle progress dialog. */
  onCantRaid?: (battleId: BattleId) => void
}) {
  const { t } = useTranslation("dailies")
  // An app left open overnight shows a new day's raids: Bonus raids opens on its top 3 again, and
  // the plan takes its own height. An open battle or material stays open.
  const day = useNow(MINUTE_MS, lastDailyResetAt)
  const [bonusShown, setBonusShown] = useState({ count: BONUS_LIMIT, day })
  const bonusShownCount =
    bonusShown.day === day ? bonusShown.count : BONUS_LIMIT
  const [grouping] = useRaidGrouping()
  const [sort] = useRaidSort()
  // The planned location whose battle and enemies are open (tapping its name).
  // The battle dialog's open state lives outside this page, so a location's info button
  // re-renders only the dialog.
  const battleDialog = useCampaignBattleDialog()
  // One read for the Shops card and its glance tile.
  const shopRecommendations = useTodayShopRecommendations()
  const view =
    raids.status === "ready"
      ? buildTodayView(raids, { bonusShownCount })
      : undefined
  const planAreaCount = view && planAreaRaidCount(view)
  const {
    areaRef,
    bonusRef,
    hold,
    onAreaFocus,
    pageRef,
    shopsRef,
    showAll,
    showAllRef,
  } = usePlanAreaHold(raids, {
    hasRaids: view !== undefined && planAreaCount !== 0,
    listKey: JSON.stringify([
      day,
      grouping,
      sort,
      raids.status === "ready" ? raids.dailyEnergy : null,
    ]),
  })
  const clipped = hold?.kind === "clip"

  // Bonus raids take the plan's place once the energy limit is spent, and whenever the plan shows no
  // node (empty, or every node raided out) but bonus raids are left (as the old lanes showed only
  // Bonus raids then).
  const bonusInPlanArea = view !== undefined && view.selection.bonusReplacesPlan
  const bonusBeside =
    view !== undefined &&
    !bonusInPlanArea &&
    view.selection.bonusEntries.length > 0
  const bonusCard = (wide: boolean) =>
    view ? (
      <TodayBonusCard
        notice={
          wide && raids.status === "ready" ? (
            <FilteredOutNotice raids={raids} />
          ) : undefined
        }
        onShowLess={() => setBonusShown({ count: BONUS_LIMIT, day })}
        onShowMore={() =>
          setBonusShown({ count: bonusShownCount + BONUS_STEP, day })
        }
        onShowLocation={battleDialog.show}
        view={view}
        wide={wide}
      />
    ) : null

  return (
    <MaterialDetailsProvider LockedNodes={LockedNodesOf} raids={raids}>
      <div
        className="@container min-w-0 space-y-3.5"
        data-testid="today-page"
        ref={pageRef}
      >
        <TodayGlance shops={shopsGlanceOf(shopRecommendations)} view={view} />
        <div
          className={cn(
            "grid items-start gap-3.5",
            "@2xl:grid-cols-2",
            "@[84rem]:grid-cols-4"
          )}
          data-testid="today-grid"
        >
          {/* Home's "Open today's raids" on a phone scrolls here (`useTodayPlanJump`). */}
          <div
            className={cn(
              "flex min-w-0 scroll-mt-[calc(var(--mobile-header-height)+1rem)] flex-col outline-none *:data-[slot=card]:grow md:scroll-mt-4 @2xl:col-span-2",
              // Clipped, the area does the cutting and draws the card's edge. A card left to shrink
              // would scroll inside itself to a focused row, its title out of view.
              clipped &&
                "relative overflow-clip rounded-[min(var(--radius-4xl),24px)] shadow-sm ring-1 ring-foreground/5 *:data-[slot=card]:shrink-0 dark:ring-foreground/10"
            )}
            data-hold={hold?.kind}
            data-testid="today-plan-area"
            id={TODAY_PLAN_ID}
            onFocus={onAreaFocus}
            ref={areaRef}
            style={
              clipped ? { height: hold.height } : { minHeight: hold?.height }
            }
            tabIndex={-1}
          >
            {bonusInPlanArea ? (
              bonusCard(true)
            ) : (
              <TodayPlanCard
                onCantRaid={onCantRaid}
                onShowLocation={battleDialog.show}
                raids={raids}
                view={view}
              />
            )}
            {clipped ? (
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center bg-linear-to-t from-card from-60% to-transparent px-4 pt-10 pb-3"
                ref={showAllRef}
              >
                <Button
                  className="pointer-events-auto"
                  onClick={showAll}
                  variant="outline"
                >
                  {planAreaCount === undefined
                    ? t("today.showMore")
                    : t("today.showAll", { count: planAreaCount })}
                </Button>
              </div>
            ) : null}
          </div>
          {/* The two columns have no box of their own on one track: every card is then a row of the
              grid, so a card leaving a column is not a move of the cards after it. Web vitals
              attribution names what moved by its id, so the columns (from two tracks) and the cards
              (on one) carry ids; without one it reports a class list. */}
          <div
            className="contents min-w-0 flex-col gap-3.5 @2xl:flex"
            id="today-col-bonus-shops"
          >
            {bonusBeside ? (
              <div
                className="min-w-0"
                data-testid="today-bonus-slot"
                id="today-bonus-slot"
                ref={bonusRef}
              >
                {bonusCard(false)}
              </div>
            ) : null}
            {/* Shops waits for the plan at every width: on one or two tracks it sits below the plan
              card, which grows when the plan arrives, and on four the Bonus raids card lands above
              it; either way it moved down the screen (layout shift). Arriving with the plan, it
              moves nothing. */}
            <div
              className={cn("min-w-0", raids.status === "loading" && "hidden")}
              data-testid="today-shops-slot"
              id="today-shops-slot"
              ref={shopsRef}
            >
              <TodayShops recommendations={shopRecommendations} />
            </div>
          </div>
          {raids.status === "ready" && view ? (
            <div
              className="contents min-w-0 flex-col gap-3.5 @2xl:flex"
              id="today-col-onslaught"
            >
              {view.onslaughtRuns.length > 0 ? (
                <TodayOnslaughtCard view={view} />
              ) : null}
              <TodaysAttemptsCard raids={raids} view={view} />
            </div>
          ) : null}
        </div>
        <CampaignBattleDialogHost
          dialog={battleDialog}
          RewardFormat={WithEventRewardFormat}
        />
      </div>
    </MaterialDetailsProvider>
  )
}
