import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import { useGuildRaidExactReadiness } from "@/entities/guild-raid-meta"
import { GuildAccessBoundary } from "@/features/guild-access"

import { GuildRaidDamageRegion } from "./damage/guild-raid-damage-region"
import { GuildRaidExactMetaRegion } from "./exact-meta/guild-raid-exact-meta-region"
import { useGuildRaidReadinessThreshold } from "../../model/guild-raids/exact-meta/use-guild-raid-readiness-threshold"
import { useGuildRaidsTutorial } from "./guild-raids.tutorial"
import type { GuildRaidsViewModel } from "../../model/guild-raids/guild-raid-status-view-model"
import { useGuildRaidsViewModel } from "../../model/guild-raids/use-guild-raids-view-model"
import { GuildRaidFreshnessFooter } from "./status/guild-raid-freshness-footer"
import { GuildRaidResourcesCard } from "./status/guild-raid-resources-card"
import { GuildRaidStatusRegion } from "./status/guild-raid-status-region"

function GuildRaidSidebar({ viewModel }: { viewModel: GuildRaidsViewModel }) {
  const { status } = viewModel
  const freshnessStatus =
    status.kind === "active" || status.kind === "noActiveSeason"
      ? status
      : undefined

  return (
    <div className="flex flex-col gap-4">
      {freshnessStatus ? (
        <GuildRaidFreshnessFooter
          freshness={freshnessStatus.freshness}
          observedAtMs={freshnessStatus.observedAtMs}
          lastGuildSyncSucceededAtMs={
            freshnessStatus.lastGuildSyncSucceededAtMs
          }
          hasRefreshError={viewModel.hasRefreshError}
          keyIssue={viewModel.keyIssue}
          isRefreshing={viewModel.isRefreshing}
          refresh={viewModel.refresh}
        />
      ) : null}
      <GuildRaidResourcesCard resources={viewModel.resources} />
    </div>
  )
}

function GuildRaidsReadyContent({ isMobile }: { isMobile: boolean }) {
  const viewModel = useGuildRaidsViewModel()
  const activeBossUnitSetId =
    viewModel.status.kind === "active"
      ? viewModel.status.season.boss.unitSetId
      : undefined
  const threshold = useGuildRaidReadinessThreshold({
    bossUnitSetId: activeBossUnitSetId ?? "",
    isObservationActive: viewModel.status.kind === "active",
    liveProgressionIndex:
      viewModel.status.kind === "active"
        ? viewModel.status.season.boss.progressionIndex
        : undefined,
  })
  // Always called (rules of hooks): an inactive boss is resolved as a harmless "" query below and
  // simply not rendered, since Meta readiness only makes sense once a boss is active.
  const exactMetaQuery = useGuildRaidExactReadiness(
    activeBossUnitSetId ?? "",
    threshold
  )
  useGuildRaidsTutorial(activeBossUnitSetId !== undefined)

  const exactMetaSection = activeBossUnitSetId ? (
    <div data-testid="guild-raid-exact-meta-section">
      <GuildRaidExactMetaRegion isMobile={isMobile} query={exactMetaQuery} />
    </div>
  ) : null
  const damageSection = activeBossUnitSetId ? (
    <div data-testid="guild-raid-damage-section">
      <GuildRaidDamageRegion liveSeason={viewModel.liveSeason} />
    </div>
  ) : null

  if (isMobile) {
    return (
      <div className="flex flex-col gap-4">
        <GuildRaidSidebar viewModel={viewModel} />
        <div data-testid="guild-raid-status-section">
          <GuildRaidStatusRegion isMobile={true} viewModel={viewModel} />
        </div>
        {exactMetaSection}
        {damageSection}
      </div>
    )
  }

  return (
    <div className="flex items-start gap-8">
      <div className="sticky top-6 w-80 shrink-0">
        <GuildRaidSidebar viewModel={viewModel} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <div data-testid="guild-raid-status-section">
          <GuildRaidStatusRegion isMobile={false} viewModel={viewModel} />
        </div>
        {exactMetaSection}
        {damageSection}
      </div>
    </div>
  )
}

export function GuildRaidsPage() {
  const isMobile = useIsMobile()

  return (
    <div
      className="flex flex-col gap-5 md:gap-7"
      data-testid={
        isMobile ? "guild-raids-mobile-shell" : "guild-raids-desktop-shell"
      }
    >
      <div className="w-full" data-testid="guild-raids-access-shell">
        <GuildAccessBoundary showGuildManagementLink>
          {() => <GuildRaidsReadyContent isMobile={isMobile} />}
        </GuildAccessBoundary>
      </div>
    </div>
  )
}
