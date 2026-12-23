import { useState } from "react"
import { useOutletContext } from "react-router"

import {
  BattleProgressDialog,
  todayQuickFilterOptions,
  useDailyRaids,
  useRaidsFilters,
  useTodayQuickFilters,
} from "@/features/daily-raids"
import type { BattleId } from "@workspace/game-domain"

import { PlanningSettingsDialog } from "@/entities/planning-setting"
import { lastDailyResetAt } from "@/entities/player-data-override"
import { MINUTE_MS, useNow } from "@/shared/lib"
import { useTodayPlanJump } from "../model/today/use-today-plan-jump"
import type { DailiesOutletContext } from "./dailies-layout"
import { TodayControls } from "./today/today-controls"
import { TodayDashboard } from "./today/today-dashboard"
import { useTodayTutorial } from "./today.tutorial"

/**
 * Dailies > Raids is the Today page itself (the multi-day plan is Plan > Schedule): one controls row
 * (quick filters, the Dailies-wide project selector, Raids Filters, the shared Planning Settings
 * dialog), then the dashboard of glance tiles and cards. Raids Filters and the quick filters (both
 * remembered per browser) change Today's plan and Bonus raids only.
 */
export function TodayPage() {
  const context = useOutletContext<DailiesOutletContext>()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [cantRaidBattleId, setCantRaidBattleId] = useState<BattleId | null>(
    null
  )
  const [quickFilters, setQuickFilters] = useTodayQuickFilters()
  const raids = useDailyRaids(context.projectId, {
    quickFilters: todayQuickFilterOptions(quickFilters),
  })
  const [raidsFilters] = useRaidsFilters()
  // "Raidable only" is offered only when today's plan raids a manual battle, and "CE nodes only"
  // only while a campaign event with reached nodes is running; each also while it is on.
  const ready = raids.status === "ready" ? raids : null
  const hiddenQuickFilters = [
    ...(ready?.hasManualRaids || quickFilters.includes("raidableOnly")
      ? []
      : (["raidableOnly"] as const)),
    ...(ready?.hasActiveEventBattles || quickFilters.includes("ceNodesOnly")
      ? []
      : (["ceNodesOnly"] as const)),
  ]
  useTodayTutorial()
  useTodayPlanJump(raids.status !== "loading")
  // An app left open overnight shows a new day's raids.
  const day = useNow(MINUTE_MS, lastDailyResetAt)
  // A new project, filter set or day is a new list, so the dashboard starts over: Bonus raids opens
  // on its top 3 again instead of keeping the previous list's expansion, and the plan area takes the
  // new plan's height.
  const selectionKey = JSON.stringify([
    context.projectId ?? null,
    quickFilters,
    raidsFilters,
    day,
  ])

  return (
    <section className="space-y-3.5" data-testid="dailies-raids-layout">
      <TodayControls
        context={context}
        onOpenSettings={() => setSettingsOpen(true)}
        hiddenQuickFilters={hiddenQuickFilters}
        onQuickFiltersChange={setQuickFilters}
        quickFilters={quickFilters}
      />
      <TodayDashboard
        key={selectionKey}
        onCantRaid={setCantRaidBattleId}
        raids={raids}
      />
      {cantRaidBattleId ? (
        <BattleProgressDialog
          battleId={cantRaidBattleId}
          onOpenChange={(open) => {
            if (!open) setCantRaidBattleId(null)
          }}
          open
        />
      ) : null}
      {settingsOpen ? (
        <PlanningSettingsDialog
          onOpenChange={setSettingsOpen}
          open={settingsOpen}
        />
      ) : null}
    </section>
  )
}
