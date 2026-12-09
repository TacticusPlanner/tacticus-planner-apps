import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import type { Rarity } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import { useDailyRaids } from "@/features/daily-raids"
import { PageToolbar } from "@/shared/ui"
import { GoalEditDialog } from "@/features/goal-planning"
import {
  BattleList,
  battlesByTier,
  CrateRewards,
  crateTrack,
  objectiveCounts,
  QuestHeader,
  QuestPicker,
  QuestSummary,
  questRewardsLeft,
  questShards,
  questTokenPlan,
  RewardsCard,
  ScoreEntry,
  scoreQuest,
  shardMeaning,
  TokenPlanCard,
  useQuestCatalog,
  useQuestInstance,
  useQuestProgress,
  useQuestPlan,
  questTeamView,
  questVerdict,
  projectQuest,
  QuestEstimateBlock,
  QuestTeamSection,
  questTierCap,
} from "@/features/quest-event"
import type {
  QuestScheduleEntry,
  QuestVerdict,
  QuestBattle,
  QuestHeroOwnership,
  QuestScoring,
} from "@/features/quest-event"
import { useAnalyticsActions } from "@/shared/analytics"
import {
  dateTimeFormat,
  useDateLocale,
  useSearchParamState,
} from "@/shared/lib"
import { useCreateGoalLauncher, useGlobalGoalPlan } from "@/entities/goal"
import { useNpcsById } from "@/entities/npc"
import { toById, useCatalogDataset, usePlayerChunk } from "@/shared/local-data"
import type { EnemyNpcs } from "@/widgets/battle-preview"

import { questDropNeed } from "../model/quest-drop-need"
import { questGoalDrops } from "../model/quest-goal-drops"
import { questGoalAction } from "../model/quest-goal-action"

import { QuestBattleDetail } from "./quest/quest-battle-detail"
import { QuestBattleDialog } from "./quest/quest-battle-dialog"
import { QuestGoalDrops } from "./quest/quest-goal-drops"
import { useQuestTutorial } from "./quest-page.tutorial"

const NO_FACTIONS: readonly string[] = []
const EMPTY_ENTRIES: ReturnType<typeof useQuestProgress>["entries"] = {}
const byUnitId = <T extends { unitId: string }>(records: T[] | null) =>
  new Map<string, T>((records ?? []).map((record) => [record.unitId, record]))
type BattleSource = "list" | "pointsLeft" | "goalDrops" | "stepper"
const anyValue = () => true
const NO_RUNS: readonly QuestScheduleEntry[] = []

/**
 * Dailies > Quest (design D6): the running quest (or the one in its claim window, or the next one as a
 * read-only preview), its 17 battles by tier with the player's best attempt per battle, the points and
 * crates they add up to, and the selected battle's detail. A picker browses any catalog quest
 * read-only, and is held in the URL (`?hero=`). With no quest running or announced, the last quest
 * opens read-only (audit N1). Both layouts read summary, battles, goal drops, attempts, rewards
 * (audit L1). Desktop puts the selected battle's detail in a sticky right column that scrolls on its
 * own, so picking a low battle shows its detail (L2). Mobile opens a battle full screen with
 * Previous / Next (D1).
 */
export function QuestPage() {
  const { t } = useTranslation(["quest", "characters"])
  const isMobile = useIsMobile()
  const state = useQuestInstance()
  const { quests, crates } = useQuestCatalog()
  const instance = state.status === "ready" ? state.instance : null
  const schedule = state.status === "ready" ? state.schedule : NO_RUNS
  const { captureEvent } = useAnalyticsActions()
  const dateLocale = useDateLocale()
  const questsById = quests.status === "ready" ? quests.data : undefined
  // Checked against the catalog below, not by the hook: a callback over the catalog map would keep
  // React Compiler from memoizing the page.
  const [urlHero, setUrlHero] = useSearchParamState<string>(
    "hero",
    anyValue,
    ""
  )
  const currentHero = instance?.featuredCharacterId ?? null
  // No quest running, claimable or announced: the last one that ran, read-only (audit N1).
  const lastHero = useMemo(
    () =>
      state.status === "ready" && !state.instance
        ? (state.schedule.findLast((run) => run.status === "past")?.heroId ??
          null)
        : null,
    [state]
  )
  const browsedHero =
    urlHero !== "" && (questsById === undefined || questsById.has(urlHero))
      ? urlHero
      : null
  const browsing =
    (browsedHero !== null && browsedHero !== currentHero) ||
    (currentHero === null && lastHero !== null)
  const heroId = browsing ? (browsedHero ?? lastHero) : currentHero
  const quest = heroId ? questsById?.get(heroId) : undefined
  const battles = useMemo(() => quest?.battles ?? [], [quest])
  const counts = useMemo(() => objectiveCounts(battles), [battles])
  const editable =
    !browsing && (instance?.phase === "running" || instance?.phase === "claim")
  const progress = useQuestProgress(
    editable ? instance.key : null,
    counts,
    quest ?? null
  )
  const entries = editable ? progress.entries : EMPTY_ENTRIES
  const crateList = crates.status === "ready" ? crates.data : undefined
  const score = useMemo(
    () =>
      quest
        ? scoreQuest(battles, entries, crateList ?? [], quest.scorePoints)
        : null,
    [quest, battles, entries, crateList]
  )

  const characters = useCatalogDataset("characters", toById)
  const charactersById =
    characters.status === "ready" ? characters.data : undefined
  const heroName = (id: string | null) =>
    id ? charactersById?.get(id)?.name : undefined
  const shownHeroLabel = heroId
    ? t(`characters:${heroId}`, { defaultValue: heroName(heroId) ?? heroId })
    : ""
  const playerCharacters = usePlayerChunk("characters", byUnitId)
  const playerShards = usePlayerChunk("inventory-shards", byUnitId)
  const ownership: QuestHeroOwnership = (() => {
    if (!heroId) return null
    if (playerCharacters.status !== "ready" || playerShards.status !== "ready")
      return null
    if (playerCharacters.data.size === 0 && playerShards.data.size === 0)
      return null
    const owned = playerCharacters.data.get(heroId)
    return owned
      ? { owned: true, shards: owned.shards }
      : { owned: false, shards: playerShards.data.get(heroId)?.amount ?? 0 }
  })()

  const npcsRead = useNpcsById()
  const npcs: EnemyNpcs =
    npcsRead.status === "ready"
      ? npcsRead.data
      : npcsRead.status === "error"
        ? "unavailable"
        : "pending"
  const upgrades = useCatalogDataset("upgrades", toById)
  const upgradesById = upgrades.status === "ready" ? upgrades.data : undefined
  const equipment = useCatalogDataset("equipment")
  const raids = useDailyRaids()

  const [picked, setPicked] = useState<number | null>(null)
  // Editing a battle pins it as the selection, so the default (the battle with the most points
  // left) never moves the detail away while the player types.
  const editActions = useMemo(() => {
    const entered = (
      battle: number,
      field: "medals" | "lightning" | "objective"
    ) => {
      setPicked(battle)
      if (heroId)
        captureEvent({ type: "quest_score_entered", heroId, battle, field })
    }
    return {
      setMedals: (battle: number, medals: number) => {
        entered(battle, "medals")
        progress.actions.setMedals(battle, medals)
      },
      setLightning: (battle: number, points: number) => {
        entered(battle, "lightning")
        progress.actions.setLightning(battle, points)
      },
      setObjective: (battle: number, index: number, ticked: boolean) => {
        entered(battle, "objective")
        progress.actions.setObjective(battle, index, ticked)
      },
      setBundle: progress.actions.setBundle,
      setTokens: progress.actions.setTokens,
    }
  }, [progress.actions, heroId, captureEvent])
  const hasScore = !!score && score.total > 0
  const defaultBattle = hasScore
    ? (score.pointsLeft[0]?.number ?? battles[0]?.number ?? null)
    : (battles[0]?.number ?? null)
  const selectedNumber =
    picked !== null && battles.some((battle) => battle.number === picked)
      ? picked
      : defaultBattle
  const selectedIndex = battles.findIndex(
    (battle) => battle.number === selectedNumber
  )
  const selected = battles[selectedIndex]
  const [sheetOpen, setSheetOpen] = useState(false)
  const equipmentList =
    equipment.status === "ready" ? equipment.data : undefined
  const plan = useQuestPlan({
    battles,
    featuredCharacterId: heroId,
    allowedFactionIds: quest?.allowedFactionIds ?? NO_FACTIONS,
    equipment: equipmentList,
    scoring: quest?.scorePoints ?? null,
  })
  const teamView = questTeamView(plan, selected?.number ?? null)
  const selectedPlan =
    plan.status === "ready" && selected
      ? plan.battles.get(selected.number)
      : undefined
  // Verdicts show a dash while loading, and nothing when no estimate can be made.
  const estimates = new Map(
    plan.status === "ready"
      ? [...plan.battles].flatMap(([number, entry]) =>
          entry.estimate ? [[number, entry.estimate] as const] : []
        )
      : []
  )
  const verdicts: ReadonlyMap<number, QuestVerdict> | undefined =
    plan.status === "loading"
      ? new Map(battles.map((battle) => [battle.number, "pending" as const]))
      : estimates.size > 0
        ? new Map(
            [...estimates].map(([number, estimate]) => [
              number,
              questVerdict(estimate),
            ])
          )
        : undefined
  // A projection needs entered scores: none in a preview or a browsed quest. While battles are open
  // an entry can still be beaten on a replay (audit S1).
  const projection =
    editable && quest && estimates.size > 0
      ? projectQuest(
          battles,
          entries,
          estimates,
          crateList ?? [],
          quest.scorePoints,
          instance.phase === "running"
        )
      : null
  const unitName = (id: string) =>
    t(`characters:${id}` as never, {
      defaultValue: heroName(id) ?? id,
    }) as string
  const firstOpenTier = useMemo(() => {
    const groups = battlesByTier(battles)
    return (
      groups.find((group) => {
        const tier = score?.tiers.find((entry) => entry.tier === group.tier)
        return !tier || tier.points < tier.max
      })?.tier ??
      groups[0]?.tier ??
      null
    )
  }, [battles, score])
  const [toggledTiers, setToggledTiers] = useState<ReadonlySet<Rarity> | null>(
    null
  )
  const openTiers =
    toggledTiers ?? new Set(firstOpenTier ? [firstOpenTier] : [])
  const toggleTier = (tier: Rarity) => {
    const next = new Set(openTiers)
    if (next.has(tier)) next.delete(tier)
    else next.add(tier)
    setToggledTiers(next)
  }
  const select = (battle: number, source: BattleSource) => {
    setPicked(battle)
    if (isMobile) setSheetOpen(true)
    if (heroId)
      captureEvent({ type: "quest_battle_opened", heroId, battle, source })
  }
  const selectFrom = (source: BattleSource) => (battle: number) =>
    select(battle, source)
  const pickHero = (id: string) => {
    setUrlHero(id === currentHero ? "" : id)
    setPicked(null)
    setToggledTiers(null)
    captureEvent({
      type: "quest_hero_browsed",
      heroId: id,
      status: schedule.find((run) => run.heroId === id)?.status ?? "none",
    })
  }

  const unlockCosts = useCatalogDataset("unlock-shard-costs", toById)
  const ascensionCosts = useCatalogDataset("ascension-costs", toById)
  const goalPlan = useGlobalGoalPlan()
  const launchCreateGoal = useCreateGoalLauncher()
  const [editGoalId, setEditGoalId] = useState<string | null>(null)
  const [rewardsOpen, setRewardsOpen] = useState(false)
  const heroRecord = heroId ? charactersById?.get(heroId) : undefined
  const medals = battles.map((battle) => entries[battle.number]?.medals ?? 0)
  const bundle = editable && progress.bundle
  const shards = questShards(medals, bundle)
  const ownedRecord =
    heroId && playerCharacters.status === "ready"
      ? playerCharacters.data.get(heroId)
      : undefined
  const meaning = shardMeaning({
    shards,
    owned: ownedRecord
      ? {
          progression: ownedRecord.progressionIndex,
          shards: ownedRecord.shards,
        }
      : null,
    notOwnedShards: ownership && !ownership.owned ? ownership.shards : null,
    initialRarity: heroRecord?.initialRarity,
    unlockCostByRarity:
      unlockCosts.status === "ready" ? unlockCosts.data : undefined,
    ascensionCostByProgression:
      ascensionCosts.status === "ready" ? ascensionCosts.data : undefined,
  })
  const goalAction = heroId
    ? questGoalAction({
        heroId,
        owned: !!ownedRecord,
        meaning,
        goals: goalPlan.active,
        currentProgression: ownedRecord?.progressionIndex,
      })
    : null
  const tokenPlan =
    instance && state.status === "ready" && !browsing && quest && score
      ? questTokenPlan({
          phase: instance.phase,
          bank: quest.tokens,
          startMs: Date.parse(instance.entry.startUtc),
          endMs: Date.parse(instance.entry.endUtc),
          nowMs: state.nowMs,
          tokens: editable ? progress.tokens : null,
          battlesToImprove: score.pointsLeft.length,
        })
      : null

  useQuestTutorial({
    hasPicker: (questsById?.size ?? 0) > 0,
    hasBattles: battles.length > 0,
    editable,
    browsing,
    hasTokens: !!tokenPlan,
    hasEstimate: !!selectedPlan?.estimate,
  })

  // Calendar order with dates and Live / Next (audit N2); heroes with no run come last.
  const heroes = useMemo(() => {
    const runs = new Map(schedule.map((run) => [run.heroId, run]))
    const order = new Map(schedule.map((run, index) => [run.heroId, index]))
    return [...(questsById?.keys() ?? [])]
      .map((id) => ({
        id,
        name: charactersById?.get(id)?.name,
        run: runs.get(id),
      }))
      .toSorted(
        (a, b) =>
          (order.get(a.id) ?? Number.POSITIVE_INFINITY) -
          (order.get(b.id) ?? Number.POSITIVE_INFINITY)
      )
  }, [questsById, charactersById, schedule])
  const picker = (
    <QuestPicker
      heroes={heroes}
      isMobile={isMobile}
      onChange={pickHero}
      value={heroId}
    />
  )
  const team = (
    <>
      <QuestTeamSection
        battleNumber={selected?.number ?? null}
        nameOf={unitName}
        onOptionsOpen={() =>
          heroId && selected
            ? captureEvent({
                type: "quest_team_options_opened",
                heroId,
                battle: selected.number,
              })
            : undefined
        }
        view={teamView}
      />
      {selected ? (
        <QuestEstimateBlock
          estimate={selectedPlan?.estimate ?? null}
          nameOf={unitName}
          objectives={selected.objectives}
        />
      ) : null}
    </>
  )
  // Without a roster only the featured hero's own verdicts hold.
  const badges =
    teamView.status === "ready"
      ? teamView.team.badges
      : teamView.status === "unsynced"
        ? teamView.team.badges.map((badge) =>
            badge.kind === "unreachable" || badge.kind === "dependsOnPlay"
              ? badge
              : { kind: "none" as const }
          )
        : undefined
  const opensAt =
    instance?.phase === "preview" && !browsing
      ? dateTimeFormat(dateLocale, {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(Date.parse(instance.entry.startUtc))
      : null
  // A browsed quest shows no inputs at all; a preview says when scores open (audit S4).
  const scoreEntry = (battle: QuestBattle, scoring: QuestScoring) =>
    browsing ? null : opensAt ? (
      <p
        className="rounded-xl border p-3 text-sm text-muted-foreground"
        data-testid="quest-scores-open"
      >
        {t("quest:entry.opens", { when: opensAt })}
      </p>
    ) : (
      <ScoreEntry
        actions={editable ? editActions : null}
        battle={battle}
        entry={entries[battle.number]}
        scoring={scoring}
      />
    )
  const detail = (battle: QuestBattle, scoring: QuestScoring) => (
    <QuestBattleDetail
      badges={badges}
      battle={battle}
      cap={questTierCap(battle.tier, equipmentList)}
      enemyPower={selectedPlan?.enemyPower ?? null}
      entry={scoreEntry(battle, scoring)}
      heroName={shownHeroLabel}
      isMobile={isMobile}
      need={questDropNeed(raids, battle.loot.upgradeId)}
      npcs={npcs}
      retryNpcs={npcsRead.status === "error" ? npcsRead.retry : undefined}
      scoring={scoring}
      showTitle={!isMobile}
      team={team}
      upgrade={upgradesById?.get(battle.loot.upgradeId)}
    />
  )
  const step = (offset: number) => {
    const target = battles[selectedIndex + offset]
    return target ? () => select(target.number, "stepper") : undefined
  }

  const battleArea = (() => {
    if (!heroId) return null
    if (quests.status === "loading") {
      return (
        <div data-testid="quest-battles-loading">
          <span className="sr-only">{t("quest:battles.loading")}</span>
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      )
    }
    if (quests.status === "error") {
      return (
        <div
          className="flex flex-col items-start gap-2"
          data-testid="quest-battles-error"
        >
          <p className="text-sm text-destructive">{t("quest:battles.error")}</p>
          <Button onClick={quests.retry} variant="outline">
            {t("quest:status.retry")}
          </Button>
        </div>
      )
    }
    if (!quest || battles.length === 0) {
      return (
        <p
          className="text-sm text-muted-foreground"
          data-testid="quest-battles-empty"
        >
          {t("quest:battles.noData")}
        </p>
      )
    }
    const summary =
      !browsing && score ? (
        <QuestSummary
          compact={isMobile}
          crateCount={crateList ? crateList.length : null}
          nextCrateRewards={
            score.nextCrate && crateList ? (
              <CrateRewards
                alliance={heroRecord?.alliance ?? null}
                rewards={
                  crateList.find(
                    (crate) => crate.number === score.nextCrate?.number
                  )?.rewards ?? []
                }
              />
            ) : null
          }
          onSelect={selectFrom("pointsLeft")}
          projected={projection?.score ?? null}
          saveFailed={progress.saveFailed}
          score={score}
          showPointsLeft={editable}
          tokenPlan={tokenPlan}
        />
      ) : null
    const tokensCard = tokenPlan ? (
      <TokenPlanCard
        onTokensChange={
          editable && instance.phase === "running"
            ? (count) => {
                progress.actions.setTokens(count, new Date().toISOString())
                if (heroId)
                  captureEvent({
                    type: "quest_tokens_set",
                    heroId,
                    cleared: count === null,
                  })
              }
            : null
        }
        plan={tokenPlan}
        tokens={editable ? progress.tokens : null}
      />
    ) : null
    const crateViews = crateList && score ? crateTrack(crateList, score) : null
    const rewardsCard = (
      <RewardsCard
        alliance={heroRecord?.alliance ?? null}
        bundle={bundle}
        crates={crateViews}
        goalAction={
          goalAction ? (
            <Button
              onClick={() => {
                if (goalAction.kind === "open") setEditGoalId(goalAction.goalId)
                else launchCreateGoal(goalAction.prefill)
                if (heroId)
                  captureEvent({
                    type: "quest_goal_opened",
                    heroId,
                    action: goalAction.kind === "open" ? "open" : "create",
                  })
              }}
              size="sm"
              variant="outline"
            >
              {goalAction.kind === "open"
                ? t("quest:rewards.openGoal")
                : t("quest:rewards.createGoal")}
            </Button>
          ) : null
        }
        hero={shownHeroLabel}
        isMobile={isMobile}
        left={
          browsing || !crateViews ? null : questRewardsLeft(shards, crateViews)
        }
        meaning={meaning}
        onBundleChange={
          editable
            ? (next) => {
                progress.actions.setBundle(next)
                if (heroId)
                  captureEvent({
                    type: "quest_bundle_toggled",
                    heroId,
                    bundle: next,
                  })
              }
            : null
        }
        onOpenChange={setRewardsOpen}
        open={rewardsOpen}
        projectedShards={
          projection
            ? questShards(projection.battleMedals, bundle).earned
            : null
        }
        retryCrates={crates.retry}
        shards={shards}
      />
    )
    const goalDrops = (
      <QuestGoalDrops
        drops={questGoalDrops(raids, battles)}
        onSelect={selectFrom("goalDrops")}
        upgradesById={upgradesById}
      />
    )
    const list = (
      <BattleList
        battles={battles}
        isMobile={isMobile}
        npcs={npcsRead.status === "ready" ? npcsRead.data : undefined}
        onSelect={selectFrom("list")}
        onToggleTier={toggleTier}
        openTiers={openTiers}
        score={browsing ? null : score}
        selected={selectedNumber}
        upgradesById={upgradesById}
        verdicts={verdicts}
      />
    )
    if (isMobile) {
      return (
        <div className="space-y-5" data-testid="quest-sections">
          {summary}
          {list}
          {goalDrops}
          {tokensCard}
          {rewardsCard}
          <QuestBattleDialog
            battle={selected}
            next={step(1)}
            onOpenChange={setSheetOpen}
            open={sheetOpen}
            position={t("quest:nav.position", {
              index: selectedIndex + 1,
              count: battles.length,
            })}
            previous={step(-1)}
          >
            {selected ? detail(selected, quest.scorePoints) : null}
          </QuestBattleDialog>
        </div>
      )
    }
    return (
      <div
        className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-start gap-6"
        data-testid="quest-sections"
      >
        <div className="space-y-5">
          {summary}
          {list}
          {goalDrops}
          {tokensCard}
          {rewardsCard}
        </div>
        <div
          className="sticky top-[calc(var(--desktop-top-bar-height)+1rem)] max-h-[calc(100svh-var(--desktop-top-bar-height)-2rem)] overflow-y-auto overscroll-contain rounded-xl"
          data-testid="quest-detail-column"
        >
          {selected ? (
            <div data-testid="quest-selected">
              {detail(selected, quest.scorePoints)}
            </div>
          ) : null}
        </div>
      </div>
    )
  })()

  return (
    <section className="space-y-5" data-testid="quest-page">
      <PageToolbar
        find={
          <>
            {picker}
            {browsing && currentHero ? (
              <Button
                data-testid="quest-back"
                onClick={() => pickHero(currentHero)}
                variant="outline"
              >
                {t("quest:picker.back")}
              </Button>
            ) : null}
          </>
        }
        testId="quest-toolbar"
      />
      <div data-testid="quest-status">
        <QuestHeader
          allowedFactionIds={quest?.allowedFactionIds ?? []}
          browsing={browsing}
          enemyFactionIds={
            quest?.enemyFactionIds ??
            (typeof instance?.entry.parameters?.enemyFactionId === "string"
              ? [instance.entry.parameters.enemyFactionId]
              : [])
          }
          heroId={heroId}
          heroName={heroName(heroId)}
          ownership={ownership}
          state={state}
        />
      </div>
      {browsing ? (
        <p
          className="text-sm text-muted-foreground"
          data-testid="quest-browsing"
        >
          {currentHero === null
            ? t("quest:picker.notAnnounced")
            : t("quest:picker.browsing")}
        </p>
      ) : instance?.phase === "preview" ? (
        <p
          className="text-sm text-muted-foreground"
          data-testid="quest-preview-note"
        >
          {t("quest:status.previewNote")}
        </p>
      ) : null}
      {battleArea}
      <GoalEditDialog
        goalId={editGoalId}
        onOpenChange={(open) => !open && setEditGoalId(null)}
      />
    </section>
  )
}
