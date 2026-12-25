import { useId, useState } from "react"
import { Link, useLocation, useParams } from "react-router"
import { useTranslation } from "react-i18next"
import { useIsAuthenticated } from "@azure/msal-react"
import { abilityIcon, mowIcon } from "@workspace/game-catalog"
import type { MowStorageModel } from "@workspace/game-catalog"
import { progressionOrder, progressionRarity } from "@workspace/game-domain"
import type { Progression } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import {
  readUnitOrigin,
  unitNeighbours,
  unitOriginState,
} from "@/entities/unit"
import { useAbilityText } from "@/shared/ability-text"
import { useCatalogDataset } from "@/shared/local-data"
import { useTourPageSteps } from "@/shared/tour"
import { ProgressionSelect, ProgressionSummary } from "@/shared/ui"
import { useUnitPowerContext } from "@/shared/unit-power"

import { MOWS_PATH } from "../mows/mows-list-page"
import {
  useMowListItems,
  useMowsCatalog,
} from "../../model/mows/use-mows-catalog"
import { AbilityPanel } from "@/widgets/ability-panel"
import { usePageHead } from "@/shared/lib"
import { UnitHeader } from "../unit/unit-header"
import type { ValuesMode } from "../unit/unit-header"
import { UnitCreateGoalButton } from "../unit/unit-create-goal-button"
import { UnitHeaderActions } from "../unit/unit-header-actions"
import { UnitNavBar } from "../unit/unit-nav-bar"
import { UnitPowerValue } from "../unit/unit-power-value"
import { UnitTabs } from "../unit/unit-tabs"
import { useSyncedCatalogDataset } from "../../model/unit/use-catalog-dataset"
import { MOW_UNIT_TABS } from "../../model/unit/unit-page-tabs"
import { useUnitTab } from "../../model/unit/use-unit-tab"
import { MowMythicPanel } from "./mow-mythic-panel"
import { MowUnitDetails } from "./mow-unit-details"
import { useMowUnitTutorial } from "./mow-unit.tutorial"
import {
  MOW_STARTING_PROGRESSION,
  MOW_STARTING_RARITY,
  costsByLevel,
  mowAbilityLevels,
  mowMaxAbilityLevel,
  mowPowerFigure,
  mythicLevel,
  toMythicLevels,
} from "../../model/mow-unit/mow-unit.view-model"
import type { MythicLevels } from "../../model/mow-unit/mow-unit.view-model"
import {
  calculateMowUpgrades,
  ownedMowStock,
} from "../../model/mow-unit/mow-upgrades.model"
import type {
  MowAbility,
  MowCostRung,
} from "../../model/mow-unit/mow-upgrades.model"
import { MowUpgradesTab } from "./mow-upgrades-tab"
import { useMowPlayerData } from "../../model/mow-unit/use-mow-player-data"
import { useMowUpgradeRanges } from "../../model/mow-unit/use-mow-upgrade-ranges"

/** `/library/machines-of-war/:entityId`: one Machine of War's unit page. */
const noMythicLevels: MythicLevels = new Map()

export function MowUnitPage() {
  const { entityId } = useParams()
  const catalog = useMowsCatalog()
  // The ladder sets every level cap, so the page waits for it as for `mows`: datasets sync one at a
  // time, and an unsynced ladder reads as empty, which would cap every level at 1.
  const costs = useSyncedCatalogDataset("mow-upgrade-costs")
  const { t } = useTranslation(["library", "common"])
  const mow = entityId ? catalog.byId.get(entityId) : undefined
  // A missing unit is titled as such and kept out of search indexes.
  usePageHead(
    catalog.status === "ready" && !mow
      ? { title: t("common:notFound.title"), noindex: true }
      : undefined
  )

  if (catalog.status === "failed" || costs.status === "failed") {
    return (
      <div className="flex flex-col items-start gap-3">
        <p data-testid="mow-unit-load-failed">{t("unit.loadFailed")}</p>
        <Button
          variant="outline"
          onClick={() => {
            catalog.retry()
            costs.retry()
          }}
        >
          {t("unit.retry")}
        </Button>
      </div>
    )
  }
  if (catalog.status === "loading" || costs.status === "loading") {
    return (
      <p className="text-muted-foreground" data-testid="mow-unit-loading">
        {t("loading")}
      </p>
    )
  }
  if (!mow) {
    return (
      <div
        className="flex flex-col items-start gap-3"
        data-testid="mow-unit-not-found"
      >
        <p>{t("unit.notFound")}</p>
        <Button asChild variant="outline">
          <Link to={MOWS_PATH}>{t("mowsList.title")}</Link>
        </Button>
      </div>
    )
  }
  // Keyed by unit, so page state (custom values, ability levels, ranges) starts afresh.
  return (
    <MowUnit key={mow.id} catalog={catalog} mow={mow} costs={costs.records} />
  )
}

function MowUnit({
  catalog,
  mow,
  costs,
}: {
  catalog: ReturnType<typeof useMowsCatalog>
  mow: MowStorageModel
  costs: readonly MowCostRung[]
}) {
  const { t } = useTranslation([
    "library",
    "mows",
    "abilities",
    "factions",
    "progression",
  ])
  const isMobile = useIsMobile()
  const isAuthenticated = useIsAuthenticated()
  const location = useLocation()
  const panelId = useId()
  const unitId = mow.id
  const name = t(`mows:${unitId}`, { defaultValue: mow.name })
  usePageHead({
    title: t("library:seo.mowTitle", {
      name,
      faction: t(`factions:${mow.faction}`, { defaultValue: mow.faction }),
    }),
  })
  const [tab, setTab] = useUnitTab(MOW_UNIT_TABS)

  // --- Player data -----------------------------------------------------------------------------
  const {
    player,
    ownership,
    shardRecord,
    unlockCosts,
    inventory,
    inventoryUpgrades,
    upgradesById,
  } = useMowPlayerData(unitId, isAuthenticated)
  const powerContext = useUnitPowerContext()
  const baseProgression = player?.progressionIndex ?? MOW_STARTING_PROGRESSION
  const [mode, setMode] = useState<ValuesMode>("base")
  const [custom, setCustom] = useState<Progression | undefined>()
  const shown =
    mode === "custom" ? (custom ?? baseProgression) : baseProgression
  const rarity = progressionRarity(shown)
  const startingValues = (label: string, details: readonly string[]) => (
    <>
      {label}{" "}
      <ProgressionSummary
        progression={MOW_STARTING_PROGRESSION}
        details={details}
      />
    </>
  )

  // --- Abilities ---------------------------------------------------------------------------------
  const playerLevels = mowAbilityLevels(player)
  const maxLevel = mowMaxAbilityLevel(costs)
  const abilityKeys: Record<MowAbility, string> = {
    primary: mow.primaryAbility.name,
    secondary: mow.secondaryAbility.name,
  }
  const abilityNames: Record<MowAbility, string> = {
    primary: t(`abilities:${abilityKeys.primary}`, {
      defaultValue: abilityKeys.primary,
    }),
    secondary: t(`abilities:${abilityKeys.secondary}`, {
      defaultValue: abilityKeys.secondary,
    }),
  }
  // Player data can arrive after the first render, so a level follows the player's until changed.
  const [levelOverrides, setLevelOverrides] = useState<
    Partial<Record<MowAbility, number>>
  >({})
  const levels: Record<MowAbility, number> = {
    primary: levelOverrides.primary ?? playerLevels.primary,
    secondary: levelOverrides.secondary ?? playerLevels.secondary,
  }

  // The mythic ability follows the blue stars of the values shown.
  const mythicKey = mow.mythicAbility?.name
  // Only this MoW's abilities' rules text is fetched, after the page paints.
  const abilityText = useAbilityText(
    [abilityKeys.primary, abilityKeys.secondary, mythicKey].filter(
      (id): id is string => id !== undefined
    )
  )
  const mythicName = mythicKey
    ? t(`abilities:${mythicKey}`, { defaultValue: mythicKey })
    : t("mowUnit.mythic.unnamed")
  const mythicLevelsRead = useCatalogDataset(
    "progression-rules",
    toMythicLevels
  )
  const mythicLevels =
    mythicLevelsRead.status === "ready" ? mythicLevelsRead.data : noMythicLevels
  const mythic = mythicLevel(shown, mythicLevels)
  const power = mowPowerFigure(
    unitId,
    shown,
    levels,
    powerContext,
    ownership === "loading"
  )

  // --- Ability upgrades --------------------------------------------------------------------------
  const { ranges, setFrom, setTo } = useMowUpgradeRanges(playerLevels, maxLevel)
  const [includeOwned, setIncludeOwned] = useState(true)
  const inventoryReady =
    isAuthenticated &&
    inventory !== undefined &&
    inventoryUpgrades !== undefined
  // At most 118 steps, so it is recalculated on every change, as the tab specifies.
  const result = calculateMowUpgrades({
    recipes: {
      primary: mow.primaryAbility.recipes,
      secondary: mow.secondaryAbility.recipes,
    },
    costsByLevel: costsByLevel(costs),
    upgradesById,
    ranges,
    owned:
      inventoryReady && includeOwned
        ? ownedMowStock(inventory, inventoryUpgrades, mow.alliance)
        : undefined,
  })

  // --- Navigation -------------------------------------------------------------------------------
  const listItems = useMowListItems(catalog.records)
  const origin = readUnitOrigin(location.state) ?? {
    kind: "list" as const,
    ids: listItems.map((item) => item.id),
  }
  const neighbours = unitNeighbours(origin.ids, unitId)
  const nameOf = (id: string) =>
    listItems.find((item) => item.id === id)?.name ?? id
  const navTarget = (id: string | undefined) =>
    id
      ? {
          to: { pathname: `${MOWS_PATH}/${id}`, search: location.search },
          name: nameOf(id),
          state: unitOriginState(origin),
        }
      : undefined

  const allianceName = t(`npcs.alliances.${mow.alliance}`, {
    defaultValue: mow.alliance,
  })
  // The rarity and stars as icons (rarity name in a tooltip), then the levels as text.
  const yourUnitLine = player ? (
    <ProgressionSummary
      progression={player.progressionIndex}
      details={[t("mowUnit.header.levels", playerLevels)]}
    />
  ) : undefined

  useTourPageSteps(useMowUnitTutorial({ upgradesOpen: tab === "upgrades" }))

  const panel = (ability: MowAbility) => (
    <AbilityPanel
      kind={t(`mowUnit.abilities.${ability}`)}
      name={abilityNames[ability]}
      iconSrc={abilityIcon(abilityKeys[ability])}
      text={abilityText.text(abilityKeys[ability])}
      rules={abilityText}
      rarity={rarity}
      unitName={name}
      factionId={mow.faction}
      level={levels[ability]}
      onLevelChange={(level) =>
        setLevelOverrides((current) => ({ ...current, [ability]: level }))
      }
      maxLevel={maxLevel}
      playerLevel={player ? playerLevels[ability] : undefined}
      data-testid={`unit-ability-${ability}`}
    />
  )

  const mythicPanel = (
    <MowMythicPanel
      name={mythicName}
      abilityKey={mythicKey}
      text={mythicKey ? abilityText.text(mythicKey) : undefined}
      rules={mythicKey ? abilityText : undefined}
      level={mythic}
      maxLevel={Math.max(1, mythicLevels.size)}
      rarity={rarity}
      unitName={name}
      factionId={mow.faction}
    />
  )

  return (
    <div className="-mx-4 flex flex-col md:-mx-6" data-testid="mow-unit-page">
      <UnitNavBar
        back={{ to: MOWS_PATH, label: t("mowsList.title") }}
        origin={origin}
        breadcrumb={[
          t("characterUnit.breadcrumbLibrary"),
          t("mowsList.title"),
          name,
        ]}
        previous={navTarget(neighbours.previousId)}
        next={navTarget(neighbours.nextId)}
        position={
          neighbours.index >= 0
            ? t("unit.nav.position", {
                index: neighbours.index + 1,
                total: neighbours.total,
              })
            : undefined
        }
        isMobile={isMobile}
      />
      <div className="px-4 pt-6 md:px-6">
        <UnitHeader
          portraitSrc={mowIcon(unitId) ?? ""}
          portraitRarity={
            ownership === "notOwned" ? MOW_STARTING_RARITY : rarity
          }
          name={name}
          factionId={mow.faction}
          allianceId={mow.alliance}
          kindLine={t("mowUnit.header.kind", { alliance: allianceName })}
          ownership={ownership}
          signedIn={isAuthenticated}
          yourUnit={
            yourUnitLine
              ? { label: t("mowUnit.header.yourUnit"), line: yourUnitLine }
              : undefined
          }
          notUnlockedText={startingValues(t("mowUnit.header.notUnlocked"), [])}
          showingText={startingValues(t("mowUnit.header.showing"), [
            t("mowUnit.header.abilitiesStart"),
          ])}
          shards={
            ownership === "notOwned"
              ? {
                  owned: shardRecord?.amount ?? 0,
                  needed: unlockCosts?.get(MOW_STARTING_RARITY)?.shards ?? 0,
                }
              : undefined
          }
          mode={mode}
          onModeChange={(next) => {
            setMode(next)
            if (next === "custom" && !custom) setCustom(baseProgression)
          }}
          power={
            <UnitPowerValue
              label={t("mowUnit.power.label")}
              figure={power}
              isMobile={isMobile}
            />
          }
          customControls={
            <div className="w-56">
              <ProgressionSelect
                label={t("unit.values.stars")}
                value={shown}
                options={progressionOrder}
                onChange={setCustom}
              />
            </div>
          }
          action={
            <UnitHeaderActions
              unitId={unitId}
              isMobile={isMobile}
              createGoal={
                isAuthenticated ? (
                  <UnitCreateGoalButton
                    entityType="Mow"
                    unitId={unitId}
                    name={name}
                    ownership={ownership}
                    isMobile={isMobile}
                  />
                ) : undefined
              }
            />
          }
          isMobile={isMobile}
        />
      </div>
      {/* Tabs and panel share a parent so the mobile tab bar stays stuck while the panel scrolls. */}
      <div className="mt-5">
        <UnitTabs
          tabs={[
            { id: "details", label: t("unit.tabs.details") },
            { id: "upgrades", label: t("mowUnit.tabs.upgrades") },
          ]}
          active={tab}
          onSelect={setTab}
          label={t("unit.tabs.label")}
          isMobile={isMobile}
          panelId={panelId}
          className="md:mx-6"
        />
        <div
          id={panelId}
          role="tabpanel"
          aria-labelledby={`${panelId}-tab-${tab}`}
          className="px-4 pt-5 pb-10 md:px-6"
        >
          {tab === "details" ? (
            <MowUnitDetails
              panels={{
                primary: panel("primary"),
                secondary: panel("secondary"),
                mythic: mythicPanel,
              }}
              metas={{
                primary: t("unit.ability.levelShort", {
                  level: levels.primary,
                }),
                secondary: t("unit.ability.levelShort", {
                  level: levels.secondary,
                }),
                mythic:
                  mythic === undefined
                    ? t("mowUnit.mythic.unlocks")
                    : t("unit.ability.levelShort", { level: mythic }),
              }}
              names={{ ...abilityNames, mythic: mythicName }}
              isMobile={isMobile}
            />
          ) : (
            <MowUpgradesTab
              alliance={mow.alliance}
              abilityNames={abilityNames}
              ranges={ranges}
              maxLevel={maxLevel}
              onFromChange={setFrom}
              onToChange={setTo}
              result={result}
              includeOwned={inventoryReady ? includeOwned : undefined}
              onIncludeOwnedChange={setIncludeOwned}
              upgradesById={upgradesById}
              isMobile={isMobile}
            />
          )}
        </div>
      </div>
    </div>
  )
}
