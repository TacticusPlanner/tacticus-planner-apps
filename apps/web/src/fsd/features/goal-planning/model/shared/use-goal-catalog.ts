import { useCallback, useMemo } from "react"
import { useTranslation } from "react-i18next"
import { factionRank, groupByFaction } from "@workspace/game-domain"
import type { FactionGroup, UnitId } from "@workspace/game-domain"
import type { CampaignDefinitionStorageModel } from "@workspace/game-catalog"

import {
  useRaidLocationRules,
  useStoredPlanRaidSettings,
  withLocationRules,
  withShardLocationRules,
} from "@/entities/planning-setting"
import { useEligibleCampaignBattles } from "@/entities/player-data-override"
import {
  mapCampaignBattleStorageToDomain,
  mapCharacterStorageToDomain,
  useUpgradesById,
} from "@/entities/rank-lookup"
import type { UpgradesById } from "@/entities/rank-lookup"
import { toById, useCatalogDataset } from "@/shared/local-data"
import { readyData } from "@/shared/lib"
import { useUnitName } from "@/shared/unit-name"

/**
 * The static-catalog reads the goal-creation Sheet needs (character picker + upgrade requirements
 * for the Rank-goal preview), id-keyed for O(1) lookup by the rank-lookup calc functions. This
 * mirrors `pages/library/.../hooks/use-character-lookup-catalog.ts` rather than importing it — FSD
 * forbids a page depending on another page, so the (small) catalog-loading logic is duplicated here
 * from the same lower-layer (`features`/`shared`) building blocks instead of reaching across pages.
 * `t` is bound with its own `useTranslation` call for the same reason as that hook: i18next's
 * `TFunction<Ns>` is nominally branded per namespace list.
 *
 * Mounted once per goal row, so every dataset comes from the shared read cache (one IndexedDB read
 * per dataset, whatever the row count) and every map is a module-level selector.
 */
export function useGoalCatalog() {
  const { t } = useTranslation(["characters", "factions"])

  const charactersRead = useCatalogDataset("characters", toById)
  const catalogCharactersById = readyData(charactersRead)

  const upgradesRead = useUpgradesById()
  const catalogUpgradesById = readyData(upgradesRead) ?? emptyUpgradesById

  // Battle economics (energy cost) for the estimation engine (plan §16 phase 4) — mirrors
  // `pages/library/.../use-character-lookup-catalog.ts`'s `battlesById`, duplicated for the same
  // page-can't-import-page reason as the rest of this hook.
  const campaignBattlesRead = useCatalogDataset("campaign-battles")
  const campaignBattles = readyData(campaignBattlesRead)
  const campaignDefinitionsRead = useCatalogDataset("campaign-definitions")
  const campaignDefinitions = readyData(campaignDefinitionsRead)
  const releaseTypeByGroupId =
    readyData(
      useCatalogDataset("campaign-definitions", toReleaseTypeByGroupId)
    ) ?? emptyReleaseTypeByGroupId
  // The account's raid locations matrix, carried by the farm locations themselves, so every estimate
  // and location default built from this catalog follows it.
  const locationRules = useRaidLocationRules(
    campaignBattles,
    campaignDefinitions
  )
  const upgradesById = useMemo(
    () => withLocationRules(catalogUpgradesById, locationRules),
    [catalogUpgradesById, locationRules]
  )
  const charactersById = useMemo(
    () =>
      catalogCharactersById &&
      withShardLocationRules(catalogCharactersById, locationRules),
    [catalogCharactersById, locationRules]
  )
  // Raid order and "Fewer raids", for the estimates.
  const { raid: raidSettings } = useStoredPlanRaidSettings()
  // Only eligible nodes are farmable: the same rule Today and Raids Plan use (standing nodes
  // reached; event nodes only for the active event and once reached; no manual battles while
  // "Raidable only" is on), applied through the
  // daily-raids public API so every estimate consumer (Goals, Insights, blockers, per-project)
  // chooses from the same set. Not-yet-loaded event inputs mean no event node is eligible.
  const {
    farmableBattles,
    availableBattles,
    progressReachedBattles,
    campaignProgressByKey,
    ready: eligibilityReady,
    isError: eligibilityError,
    retry: retryEligibility,
  } = useEligibleCampaignBattles(campaignBattles, campaignDefinitions)
  const battlesById = useMemo(
    () =>
      new Map(
        farmableBattles.map((b) => [b.id, mapCampaignBattleStorageToDomain(b)])
      ),
    [farmableBattles]
  )
  // The same nodes with the ones "Raidable only" leaves out: what a location picker names and offers.
  // Estimates never read it.
  const availableBattlesById = useMemo(
    () =>
      new Map(
        availableBattles.map((b) => [b.id, mapCampaignBattleStorageToDomain(b)])
      ),
    [availableBattles]
  )
  // Every node reached by progress, event nodes included while their event is not running: what
  // Plan > Insights ranks campaigns and events by under "Reached". Estimates never read it.
  const reachedBattlesById = useMemo(
    () =>
      new Map(
        progressReachedBattles.map((b) => [
          b.id,
          mapCampaignBattleStorageToDomain(b),
        ])
      ),
    [progressReachedBattles]
  )
  // Every catalog battle, reached or not: what a blocked resource could be farmed from once unlocked
  // (`useFarmUnlockPaths`). Estimates never read it.
  const allBattlesById = useMemo(
    () =>
      new Map(
        (campaignBattles ?? []).map((b) => [
          b.id,
          mapCampaignBattleStorageToDomain(b),
        ])
      ),
    [campaignBattles]
  )

  const characterGroups = useMemo(
    () =>
      groupByFaction(
        [...(charactersById?.values() ?? [])].map((c) => ({
          id: c.id,
          name: t(`characters:${c.id}`, { defaultValue: c.name }),
          faction: c.faction,
        })),
        (factionId) => t(`factions:${factionId}`, { defaultValue: factionId })
      ),
    [charactersById, t]
  )

  // Machines of War (plan §16 phase 6) — no `mows` i18n namespace exists (MoW catalog records already
  // carry a plain display `name`, unlike character ids which key into translated strings), so this
  // groups on the raw catalog name directly rather than going through `t()`.
  const mowsRead = useCatalogDataset("mows", toById)
  const mowsById = readyData(mowsRead)
  const mowGroups = useMemo(
    () =>
      groupByFaction(
        [...(mowsById?.values() ?? [])].map((mow) => ({
          id: mow.id,
          name: mow.name,
          faction: mow.faction,
        })),
        (factionId) => t(`factions:${factionId}`, { defaultValue: factionId })
      ),
    [mowsById, t]
  )

  // Combined "Unit" picker (plan: merge the Character/Mow tabs into one) — same faction, same
  // group, Characters and Mows interleaved together rather than shown as separate faction lists.
  const unitGroups = useMemo(
    () => mergeUnitGroups(characterGroups, mowGroups),
    [characterGroups, mowGroups]
  )

  // Stable while the catalog is, so the goals hooks can key their memos on them.
  const getCharacter = useCallback(
    (unitId: UnitId) => {
      const record = charactersById?.get(unitId)
      return record ? mapCharacterStorageToDomain(record) : undefined
    },
    [charactersById]
  )

  const getMow = useCallback(
    (unitId: UnitId) => mowsById?.get(unitId),
    [mowsById]
  )

  // The shared ascension-orb/shard cost ladder + per-rarity unlock-shard table (plan §16 phase 7) —
  // both single catalog-wide tables, not per-character, so no grouping/id-lookup helper beyond the
  // map itself is needed.
  const ascensionCostsRead = useCatalogDataset("ascension-costs", toById)
  const ascensionCostsById = readyData(ascensionCostsRead)
  const unlockShardCostsRead = useCatalogDataset("unlock-shard-costs", toById)
  const unlockShardCostsById = readyData(unlockShardCostsRead)

  // Per-level ability cost ladders, keyed by the level a rung raises an ability to. `undefined` until
  // loaded; a missing/empty dataset just means no ability materials (see `abilityMaterialsNeed`).
  const mowUpgradeCostsByLevel = readyData(
    useCatalogDataset("mow-upgrade-costs", byLevel)
  )
  const characterAbilityCostsByLevel = readyData(
    useCatalogDataset("character-ability-costs", byLevel)
  )

  /** Display name for a goal row (list/grid) — the shared resolver, so the Goals pages, the V1
   * import report, and `features/project-management`'s assembly sheet all name units identically. */
  const getEntityName = useUnitName()

  const loading =
    charactersById === undefined || upgradesRead.status !== "ready"
  // `upgradesById` / `battlesById` default to empty maps while they load, which reads as "nothing
  // drops anywhere": a calculation that can't tell must wait on these.
  const upgradesReady = upgradesRead.status === "ready"
  const battlesReady =
    campaignBattles !== undefined &&
    campaignDefinitions !== undefined &&
    eligibilityReady
  // A failed read never becomes ready, so callers that wait on the flags above need this to leave
  // their loading state. A failed override load alone doesn't block (eligibility falls back to
  // synced progress), so it only counts while eligibility isn't ready.
  const catalogReads = [
    charactersRead,
    mowsRead,
    upgradesRead,
    campaignBattlesRead,
    campaignDefinitionsRead,
    ascensionCostsRead,
    unlockShardCostsRead,
  ]
  const catalogReadError =
    catalogReads.some((read) => read.status === "error") ||
    (eligibilityError && !eligibilityReady)
  const retryCatalogReads = () => {
    for (const read of catalogReads) {
      if (read.status === "error") read.retry()
    }
    retryEligibility()
  }

  return {
    charactersById,
    mowsById,
    upgradesById,
    battlesById,
    availableBattlesById,
    reachedBattlesById,
    allBattlesById,
    campaignProgressByKey,
    campaignDefinitions,
    locationRules,
    raidSettings,
    ascensionCostsById,
    unlockShardCostsById,
    mowUpgradeCostsByLevel,
    characterAbilityCostsByLevel,
    releaseTypeByGroupId,
    characterGroups,
    mowGroups,
    unitGroups,
    getCharacter,
    getMow,
    getEntityName,
    loading,
    upgradesReady,
    battlesReady,
    catalogReadError,
    retryCatalogReads,
  }
}

const emptyUpgradesById: UpgradesById = new Map()

const toReleaseTypeByGroupId = (
  definitions: CampaignDefinitionStorageModel[]
) => new Map(definitions.map((d) => [d.groupId, d.releaseType]))
const emptyReleaseTypeByGroupId: ReturnType<typeof toReleaseTypeByGroupId> =
  new Map()

const byLevel = <T extends { level: number }>(rows: readonly T[]) =>
  new Map(rows.map((row) => [row.level, row]))

/** Combines two already-faction-grouped lists into one, merging same-faction groups (rather than
 * appending a second same-named faction heading) and re-sorting by the shared faction order. */
function mergeUnitGroups(a: FactionGroup[], b: FactionGroup[]): FactionGroup[] {
  const byFaction = new Map<string, FactionGroup>()
  for (const group of [...a, ...b]) {
    const existing = byFaction.get(group.factionId)
    if (existing) {
      existing.members.push(...group.members)
    } else {
      byFaction.set(group.factionId, { ...group, members: [...group.members] })
    }
  }
  return [...byFaction.values()].toSorted(
    (x, y) => factionRank(x.factionId) - factionRank(y.factionId)
  )
}
