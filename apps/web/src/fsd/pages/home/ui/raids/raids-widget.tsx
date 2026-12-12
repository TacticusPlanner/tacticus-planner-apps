import { lazy, useState } from "react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { cn } from "@workspace/ui/lib/utils"
import { energyIcon } from "@workspace/game-catalog"

import {
  CampaignGroupedList,
  groupRowsByUpgradeCampaign,
  LocationRow,
  MaterialDetailsProvider,
  TODAY_PLAN_JUMP_STATE,
  useDailyRaids,
} from "@/features/daily-raids"
import type { TodayEnergyUsage } from "@/features/daily-raids"
import { EntityIcon } from "@/shared/ui"
import {
  CampaignBattleDialogHost,
  useCampaignBattleDialog,
} from "@/widgets/battle-preview"

import { homeCardLimit } from "../../model/home-card-limit"
import {
  homeRememberedCounts,
  listSkeletonShape,
} from "../../model/remembered-count"
import { useRememberedCount } from "../../model/use-remembered-count"
import { homeRaidLocations } from "../../model/home-raid-locations"
import { HomeCardFailure } from "../home-card-failure"
import { HomeListSkeleton } from "../home-list-skeleton"
import { HomeLockedNodes } from "./home-locked-nodes"
import { HOME_CARD_ACTION_CLASS } from "../home-card-action"

// Reward names and icons load with the battle dialog, not with Home.
const WithEventRewardFormat = lazy(async () => ({
  default: (await import("@/widgets/event-rewards")).WithEventRewardFormat,
}))

/** Home dashboard's Daily Raids widget: today's real (energy-budget) schedule for the account's Active
 * goals in global order (the same run as Today) — or, once today's real energy spend reaches the daily
 * limit or once every plan node is raided out, the Bonus Raids that Today then lists in the plan's place
 * (`selectTodayRaids`) — flattened to one row per battle location regardless
 * of which goal it's for, with already-raided/exhausted locations excluded (home-raids-widget spec).
 * The list shows Home's card count of locations (`homeCardLimit`), one per row, expandable in place;
 * the header shows today's energy used of the daily energy (as Today's glance) once the plan is
 * ready, and its link opens the full Today page, on a phone scrolled to its plan. */
export function RaidsWidget() {
  const { t } = useTranslation("common")
  const isMobile = useIsMobile()
  const visibleLocations = homeCardLimit(isMobile)
  const raids = useDailyRaids()
  const [expanded, setExpanded] = useState(false)
  // The location whose battle and enemies are open (tapping its name).
  // The battle dialog's open state lives outside this page, so a location's info button
  // re-renders only the dialog.
  const battleDialog = useCampaignBattleDialog()
  const today = raids.status === "ready" ? homeRaidLocations(raids) : null
  // As many placeholder rows as there were locations last time (none for a message), so the card
  // doesn't grow on arrival. A failed read keeps the last count: next time's list is likely back.
  const remembered = useRememberedCount(
    homeRememberedCounts.raidLocations,
    raids.status === "loading" || raids.status === "error"
      ? null
      : (today?.locations.length ?? 0)
  )

  const body = (() => {
    if (raids.status === "loading") {
      return (
        <HomeListSkeleton
          data-testid="home-raids-loading"
          rowClassName="rounded-lg"
          {...listSkeletonShape(remembered, visibleLocations)}
        />
      )
    }
    if (raids.status === "no-goals") {
      return (
        <p
          className="text-sm text-muted-foreground"
          data-testid="home-raids-no-goals"
        >
          {t("home.raids.noGoals")}
        </p>
      )
    }
    if (raids.status === "error") {
      return (
        <HomeCardFailure
          data-testid="home-raids-schedule-error"
          message={t("home.raids.error")}
        />
      )
    }
    if (raids.status === "no-farmable") {
      return (
        <p
          className="text-sm text-muted-foreground"
          data-testid="home-raids-empty"
        >
          {t("home.raids.empty")}
        </p>
      )
    }

    if (today === null) return null
    const { selection, locations } = today
    const limitCaption = (() => {
      if (selection.energyLimitReached)
        return (
          <p
            className="text-sm text-muted-foreground"
            data-testid="home-raids-energy-limit-reached"
          >
            {t("home.raids.limitReached")}
          </p>
        )
      if (selection.bonusReplacesPlan)
        return (
          <p
            className="text-sm text-muted-foreground"
            data-testid="home-raids-plan-done"
          >
            {t("home.raids.planDone")}
          </p>
        )
      return null
    })()
    if (locations.length === 0) {
      return (
        <div className="flex flex-col gap-2">
          {limitCaption}
          <p
            className="text-sm text-muted-foreground"
            data-testid="home-raids-empty"
          >
            {t("home.raids.empty")}
          </p>
        </div>
      )
    }

    const hiddenCount = expanded
      ? 0
      : Math.max(0, locations.length - visibleLocations)
    const shown = expanded ? locations : locations.slice(0, visibleLocations)
    const list = (
      <div className="flex flex-col gap-2">
        <CampaignGroupedList
          battleIdOf={(entry) => entry.battleId}
          // Grouped as Today groups the same upgrades, so both read alike.
          groupRows={(rows) =>
            groupRowsByUpgradeCampaign(
              rows,
              (battleId) => raids.locationsByBattleId.get(battleId)?.campaignKey
            )
          }
          locationsByBattleId={raids.locationsByBattleId}
          rows={shown}
          testId="home-raids-list"
          renderRow={(entry) => (
            <LocationRow
              entry={entry}
              key={entry.battleId}
              location={raids.locationsByBattleId.get(entry.battleId)}
              onShowLocation={battleDialog.show}
              progress={raids.resourceTotals.get(entry.resourceId)}
              resourceLabel={
                raids.resourceLabels.get(entry.resourceId) ?? entry.resourceId
              }
              resourceVisual={raids.resourceVisuals.get(entry.resourceId)}
            />
          )}
        />
        {locations.length > visibleLocations ? (
          <Button
            aria-expanded={expanded}
            className="self-start"
            data-testid="home-raids-toggle"
            onClick={() => setExpanded((value) => !value)}
            size="sm"
            variant="ghost"
          >
            {expanded
              ? t("home.raids.showLess")
              : t("home.raids.showMore", { count: hiddenCount })}
          </Button>
        ) : null}
      </div>
    )
    if (!limitCaption) return list
    return (
      <div className="flex flex-col gap-2">
        {limitCaption}
        {list}
      </div>
    )
  })()

  return (
    <Card className="h-full" data-testid="home-raids-widget" id="home-raids">
      <CardHeader>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <CardTitle>{t("home.raids.title")}</CardTitle>
          {today ? <HomeRaidsEnergy energy={today.energy} /> : null}
        </div>
        <CardAction className={HOME_CARD_ACTION_CLASS}>
          <Button asChild size="sm" variant="ghost">
            {/* On a phone Today's controls and glance tiles push the plan below the fold, so the
                link asks Today to scroll it into view. */}
            <Link
              data-testid="home-raids-open-today"
              state={isMobile ? TODAY_PLAN_JUMP_STATE : undefined}
              to="/dailies/raids"
            >
              {t("home.raids.openToday")}
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <MaterialDetailsProvider LockedNodes={HomeLockedNodes} raids={raids}>
          {body}
        </MaterialDetailsProvider>
      </CardContent>
      <CampaignBattleDialogHost
        dialog={battleDialog}
        RewardFormat={WithEventRewardFormat}
      />
    </Card>
  )
}

/** Today's energy used of the daily energy, the numbers and format of Today's glance tile: the
 *  used energy alone when the daily energy is 0 (no limit), amber once the limit is reached. */
function HomeRaidsEnergy({ energy }: { energy: TodayEnergyUsage }) {
  const { t } = useTranslation("common")
  return (
    <p
      className={cn(
        "flex items-center gap-1 text-sm text-muted-foreground tabular-nums",
        energy.overLimit && "text-energy-over"
      )}
      data-testid="home-raids-energy"
    >
      <span className="sr-only">{t("home.raids.energyLabel")}</span>
      <EntityIcon size="icon" alt="" src={energyIcon()} />
      {energy.daily > 0
        ? t("home.raids.energyValue", {
            used: Math.round(energy.used),
            daily: energy.daily,
          })
        : Math.round(energy.used)}
    </p>
  )
}
