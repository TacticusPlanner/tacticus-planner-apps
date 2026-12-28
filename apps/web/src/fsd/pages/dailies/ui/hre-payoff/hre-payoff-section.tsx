import { useDeferredValue, useRef, useState } from "react"
import type { ReactElement } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "@workspace/ui/lib/toast"

import { useHrePayoffProgress } from "@/features/hre-missions"
import type { HrePayoffActions, HrePayoffStep } from "@/features/hre-missions"
import {
  bankedEnergy,
  hreChainEffects,
  hrePayoff,
  hrePointsNeeded,
  hrePresetCosts,
  ohSoCloseCost,
} from "@/entities/hre-mission"
import type {
  HreChain,
  HrePayoffRules,
  HrePrep,
  HreRarityStepId,
} from "@/entities/hre-mission"
import { useAnalyticsActions } from "@/shared/analytics"
import { useNumberFormat } from "@/shared/lib"
import { useCatalogDataset } from "@/shared/local-data"
import { CollapsibleSection } from "@/shared/ui"

import { pickRefill } from "../../model/hre-get-ready"
import {
  chainName,
  earnablePoints,
  finishedMissionsOnly,
  payoffEndPoints,
  playableChains,
  targetPlan,
} from "../../model/hre-payoff-view"
import { useEnergyRules } from "../../model/use-hre-get-ready"
import { ChainProgress } from "./chain-progress"
import { ChainsCard } from "./chains-card"
import { EarnableCard } from "./earnable-card"
import { GetReadyCard } from "./get-ready-card"
import { GuildRaidPointsCard } from "./guild-raid-points-card"
import { PayoffCard } from "./payoff-card"
import { PointsNeededCard } from "./points-needed-card"
import { TodayCard } from "./today-card"

/**
 * Dailies > HRE for a 1.45 event (mission chains): where the event ends for the featured hero at the
 * player's points, rank and spend, the points each tier needs with a target to aim for, about how many
 * points the player can earn, what to save before the start and what the mission chains are worth
 * (upcoming), and on a running event the next crate and each chain's next mission with the chain
 * progress behind them (editable after the event too). Desktop: the payoff on the left with Get ready
 * or the points per tier, then the points
 * estimate and the points per Guild Raid battle under it; Today, My progress and the raids with
 * their points on the right, or the points per tier and the chains when the event isn't running.
 * Phone: one column, the payoff first, the raids after Today.
 */
export function HrePayoffSection({
  rules,
  eventKey,
  status,
  startUtc,
  endUtc,
  nowMs,
  prep,
  heroId,
  heroName,
  factionId,
  startRarity,
  isMobile,
  raids,
}: {
  rules: HrePayoffRules
  eventKey: string
  status: "running" | "upcoming" | "past"
  startUtc: string
  endUtc: string
  nowMs: number
  /** When to start preparing for an upcoming event. */
  prep: HrePrep | null
  /** The featured hero, or null when their id doesn't resolve. */
  heroId: string | null
  heroName: string
  factionId: string | null
  startRarity: string | null
  isMobile: boolean
  /** The raids with their points, on a running event. */
  raids: ReactElement | null
}) {
  const { t } = useTranslation("hre")
  const numbers = useNumberFormat()
  const running = status === "running"
  const [progress, actions] = useHrePayoffProgress(eventKey)
  const { captureEvent } = useAnalyticsActions()
  const [progressOpen, setProgressOpen] = useState(false)
  const event = { startUtc, endUtc, nowMs, status }
  // The projection follows the inputs a step behind, so a keystroke repaints its field first.
  const deferred = useDeferredValue(progress)
  const done = finishedMissionsOnly({
    ...event,
    chains: deferred.event.chains,
  })
  const needed = hrePointsNeeded(
    rules,
    { rank: deferred.rank, preset: deferred.preset, done },
    startRarity
  )
  const targeted = needed.find(({ step }) => step.id === deferred.event.tier)
  // A past event aims for nothing any more, but the tier picked is still the plan it ended with: the
  // points it needed with every mission finished, as it was planned.
  const target = status === "past" ? undefined : targeted
  const plannedTier =
    status === "past" && done !== null
      ? hrePointsNeeded(
          rules,
          { rank: deferred.rank, preset: deferred.preset, done: null },
          startRarity
        ).find(({ step }) => step.id === deferred.event.tier)
      : targeted
  const end = payoffEndPoints({
    ...event,
    points: deferred.event.points,
    pointsAt: deferred.event.pointsAt,
    target: deferred.event.target,
    tierPoints: plannedTier?.points ?? null,
  })
  const payoff = hrePayoff(
    rules,
    {
      points: end.points,
      rank: deferred.rank,
      preset: deferred.preset,
      done,
    },
    startRarity
  )
  const targetNeed =
    target && status !== "past"
      ? {
          step: target.step,
          plan: targetPlan({
            startUtc,
            endUtc,
            nowMs,
            status,
            needed: target.points,
            points: deferred.event.points,
          }),
        }
      : null

  const energy = useEnergyRules()
  const refill = energy ? pickRefill(energy.refills, progress.refills) : null
  const earnable =
    status !== "past" && energy && refill
      ? earnablePoints({
          startUtc,
          endUtc,
          nowMs,
          status,
          points: deferred.event.points,
          pointsAt: deferred.event.pointsAt,
          energyPerDay: energy.regenerated + refill.energy,
          // Saving energy starts with the Get ready window, not weeks ahead.
          savedEnergy: bankedEnergy({
            held: progress.event.energy,
            heldAtMs: progress.event.energyAt,
            energyCap: energy.cap,
            refillsPerDay: refill.energy,
            nowMs: Math.max(nowMs, prep?.startMs ?? nowMs),
            eventStartMs: Date.parse(startUtc),
          }).energy,
        })
      : null

  const offersNumber = rules.offersNumber ?? null
  const offers = useCatalogDataset("offers")
  const costs = hrePresetCosts(
    offers.status === "ready" ? offers.data : [],
    offersNumber
  )
  const presetCost = progress.preset === "free" ? null : costs[progress.preset]
  // The Library's offer sections name the event's hero, so the search keeps this event's offers.
  const offersPath =
    offersNumber === null
      ? null
      : `/library/offers?${new URLSearchParams({ event: "hre", q: heroName }).toString()}`

  const chains = playableChains(rules.chains, progress.preset, {
    startUtc,
    nowMs,
  })

  const trackedActions: HrePayoffActions = {
    ...actions,
    setPreset: (preset) => {
      actions.setPreset(preset)
      captureEvent({ type: "hre_payoff_preset_chosen", preset })
    },
    setRank: (rank) => {
      actions.setRank(rank)
      captureEvent({ type: "hre_payoff_rank_chosen", rank })
    },
  }
  // The last points reported as entered, so leaving the field unchanged isn't reported again.
  const points =
    status === "upcoming" ? progress.event.target : progress.event.points
  const reportedPoints = useRef(points)
  const onPointsCommitted = () => {
    if (points === reportedPoints.current) return
    reportedPoints.current = points
    if (points === null) return
    captureEvent({
      type: "hre_payoff_points_set",
      points: status === "upcoming" ? "planned" : "earned",
    })
  }
  const onTierPicked = (tier: HreRarityStepId | null) => {
    actions.setTier(tier)
    // The tier becomes the plan: points typed for another plan would hide what it needs.
    if (tier !== null && status === "upcoming") actions.setTarget(null)
    captureEvent({ type: "hre_payoff_target_chosen", tier })
  }

  /** Applies a finished step and offers to take it back. */
  const applyStep = (step: HrePayoffStep, message: string) => {
    actions.applyStep(step)
    toast.success(message, {
      action: {
        label: t("payoff.today.undo"),
        onClick: () =>
          actions.applyStep({
            chainId: step.chainId,
            missions: -(step.missions ?? 0),
            crates: -(step.crates ?? 0),
            currency: -step.currency,
          }),
      },
    })
  }
  const onMissionDone = (
    chain: HreChain,
    mission: number,
    currency: number
  ) => {
    applyStep(
      { chainId: chain.id, missions: 1, currency },
      t("payoff.today.missionDoneToast", {
        chain: chainName(t, chain.id),
        number: numbers.format(mission),
      })
    )
    captureEvent({
      type: "hre_chain_progress_changed",
      chain: chain.id,
      premium: chain.premium,
      source: "today",
    })
  }
  const onCrateOpened = (crate: { number: number; cost: number }) => {
    // A crate dearer than the currency entered empties it, and Undo gives back just that.
    const spent = Math.min(crate.cost, progress.event.currency ?? crate.cost)
    applyStep(
      { crates: 1, currency: -spent },
      t("payoff.today.crateOpenedToast", {
        number: numbers.format(crate.number),
      })
    )
    captureEvent({ type: "hre_crate_opened" })
  }

  const payoffCard = (
    <PayoffCard
      actions={trackedActions}
      end={end}
      factionId={factionId}
      heroId={heroId}
      nowMs={nowMs}
      offersPath={offersPath}
      ohSoClose={status === "past" ? null : ohSoCloseCost(rules, payoff)}
      onlyFinished={done !== null}
      onOffersOpened={() => captureEvent({ type: "hre_offers_opened" })}
      onPointsCommitted={onPointsCommitted}
      payoff={payoff}
      plannedTier={plannedTier?.step ?? null}
      planned={
        status !== "upcoming" && progress.event.points === null
          ? progress.event.target
          : null
      }
      points={points}
      pointsAt={deferred.event.pointsAt}
      preset={progress.preset}
      presetCost={presetCost}
      rank={progress.rank}
      status={status}
      target={targetNeed}
      totalCrates={rules.chests.length}
    />
  )
  const neededCard = (
    <PointsNeededCard
      earnable={earnable}
      needed={needed}
      onTierPicked={status === "past" ? null : onTierPicked}
      plan={targetNeed?.plan ?? null}
      reached={payoff.reached}
      tier={target?.step.id ?? null}
    />
  )
  const readyCard =
    status === "upcoming" && prep ? (
      <GetReadyCard
        heldEnergy={progress.event.energy}
        heldEnergyAt={progress.event.energyAt}
        nowMs={nowMs}
        onEnergyChange={actions.setEnergy}
        onRefillsChange={actions.setRefills}
        prep={prep}
        refills={progress.refills}
        startUtc={startUtc}
      />
    ) : null
  const onEstimatePlanned = (planned: number) => {
    // The estimate replaces the points typed, or the target tier's need, as the plan.
    const previous = progress.event.target
    actions.setTarget(planned)
    reportedPoints.current = planned
    toast.success(
      t("payoff.earnable.plannedToast", { points: numbers.format(planned) }),
      {
        action: {
          label: t("payoff.today.undo"),
          onClick: () => {
            actions.setTarget(previous)
            reportedPoints.current = previous
          },
        },
      }
    )
    captureEvent({ type: "hre_payoff_points_set", points: "planned" })
  }
  const estimate = earnable?.end ?? null
  const earnableCard =
    earnable && energy && refill ? (
      <EarnableCard
        earnable={earnable}
        onPlan={
          status === "upcoming" && estimate !== null
            ? () => onEstimatePlanned(estimate)
            : null
        }
        onRefillsChange={actions.setRefills}
        planned={estimate !== null && progress.event.target === estimate}
        reached={
          hrePayoff(
            rules,
            {
              points: estimate ?? 0,
              rank: deferred.rank,
              preset: deferred.preset,
              done,
            },
            startRarity
          ).reached
        }
        refill={refill}
        refills={energy.refills}
      />
    ) : null
  const chainsCard =
    status === "upcoming" ? (
      <ChainsCard
        effects={hreChainEffects(
          rules,
          {
            points: end.points,
            rank: deferred.rank,
            preset: deferred.preset,
          },
          startRarity
        )}
        factionId={factionId}
        heroName={heroName}
        payoff={payoff}
      />
    ) : null
  const todayCard = running ? (
    <TodayCard
      chains={chains}
      chests={rules.chests}
      factionId={factionId}
      heroName={heroName}
      onCrateOpened={onCrateOpened}
      onMissionDone={onMissionDone}
      progress={progress.event}
    />
  ) : null
  // Also after the event: the missions marked done decide where it ended.
  const progressSection =
    status === "upcoming" ? null : (
      <CollapsibleSection
        onOpenChange={setProgressOpen}
        open={progressOpen}
        testId="hre-payoff-progress"
        title={t("payoff.progress.title")}
        toggleTestId="hre-payoff-progress-toggle"
      >
        <ChainProgress
          actions={actions}
          chains={chains}
          crateCount={rules.chests.length}
          onChainStepped={(chain) =>
            captureEvent({
              type: "hre_chain_progress_changed",
              chain: chain.id,
              premium: chain.premium,
              source: "progress",
            })
          }
          progress={progress.event}
        />
      </CollapsibleSection>
    )

  const guildRaidCard =
    status === "past" ? null : (
      <GuildRaidPointsCard scoring={rules.guildRaidScoring ?? null} />
    )

  const note = running ? null : (
    <p
      className="text-sm text-muted-foreground"
      data-testid={status === "past" ? "hre-past-note" : "hre-preview-note"}
    >
      {status === "past"
        ? t("status.payoffPastNote")
        : t("status.payoffPreviewNote")}
    </p>
  )

  return (
    <div className="space-y-5">
      {note}
      {isMobile ? (
        <div className="space-y-5" data-testid="hre-payoff-sections">
          {payoffCard}
          {readyCard}
          {todayCard}
          {raids}
          {neededCard}
          {earnableCard}
          {guildRaidCard}
          {chainsCard}
          {progressSection}
        </div>
      ) : (
        <div
          className="grid grid-cols-2 items-start gap-6"
          data-testid="hre-payoff-sections"
        >
          <div className="space-y-5">
            {payoffCard}
            {readyCard}
            {running ? neededCard : null}
            {earnableCard}
            {guildRaidCard}
          </div>
          <div className="space-y-5">
            {running ? null : neededCard}
            {chainsCard}
            {todayCard}
            {progressSection}
            {raids}
          </div>
        </div>
      )}
    </div>
  )
}
