import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { X } from "lucide-react"
import { rarityIcon, statIcon, UpgradeIcons } from "@workspace/game-catalog"
import type { GameIcon } from "@workspace/game-catalog"
import { rarityOrder } from "@workspace/game-domain"
import type { Rarity } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import { Pressable } from "@workspace/ui/components/pressable"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { UPGRADE_STATS } from "@/entities/rank-lookup"
import type { UpgradeWithFarmLocations } from "@/entities/rank-lookup"
import { useUrlQuery } from "@/shared/lib"
import { useTourPageSteps } from "@/shared/tour"
import {
  CountBadge,
  EmptyState,
  EntityIcon,
  FilterField,
  FiltersControl,
  GroupByControl,
  ListDivider,
  LocalReadFailure,
  MultiSelect,
  PageToolbar,
  RarityIcon,
  SearchField,
  TruncatedText,
  UpgradeIcon,
} from "@/shared/ui"

import {
  CLEARED_LIBRARY_UPGRADE_FILTERS,
  LIBRARY_UPGRADE_GROUPS,
  LIBRARY_UPGRADE_KINDS,
  activeLibraryUpgradeFilterCount,
  filterLibraryUpgrades,
  groupLibraryUpgrades,
  libraryUpgradesQueryNarrows,
  listedLibraryUpgrade,
  readLibraryUpgradesQuery,
  writeLibraryUpgradesQuery,
} from "../../model/upgrades/library-upgrades"
import type { LibraryUpgradesQuery } from "../../model/upgrades/library-upgrades"
import { useLibraryUpgrades } from "../../model/upgrades/use-library-upgrades"
import { useLibraryUpgradesTutorial } from "./library-upgrades.tutorial"
import { UpgradeDetailsDialog } from "./upgrade-details-dialog"

/** The search writes the URL, so it waits for a pause in typing. */
const SEARCH_DELAY_MS = 200

const STAT_ICONS: Record<string, GameIcon | undefined> = {
  Health: statIcon("health"),
  Damage: statIcon("damage"),
  Armour: statIcon("armour"),
}

const optionIcon = (src: GameIcon | undefined) => (
  <EntityIcon alt="" className="shrink-0" size="icon" src={src} />
)

/**
 * `/library/upgrades`: every upgrade material as a tile, with search, Filters (Rarity, Stat, Kind)
 * and Group by. A tile opens the material's details (kept in `?material=`): its recipe, where to farm
 * it and the characters whose rank-ups use it. Public: catalog data, plus the roster when synced.
 */
export function UpgradesListPage() {
  const { t, i18n } = useTranslation(["inventory", "library", "progression"])
  useTourPageSteps(useLibraryUpgradesTutorial())
  const data = useLibraryUpgrades()
  const { query, update } = useUrlQuery(
    readLibraryUpgradesQuery,
    writeLibraryUpgradesQuery
  )
  const setSearch = useCallback((q: string) => update({ q }), [update])
  // Clear filters remounts the search field, so a draft still waiting on its debounce is dropped.
  const [searchKey, setSearchKey] = useState(0)
  /** The tile that opened the details, to hand focus back to on close. */
  const opener = useRef<{ button: HTMLElement; id: string } | null>(null)
  const upgrades =
    data.read.status === "ready" ? data.read.data.upgrades : undefined
  const { name } = data
  const groups = useMemo(
    () =>
      upgrades
        ? groupLibraryUpgrades(
            filterLibraryUpgrades(
              upgrades,
              query,
              (upgrade) => name(upgrade.id, upgrade.label),
              i18n.language
            ),
            query.group
          )
        : [],
    [upgrades, query, name, i18n.language]
  )
  const clear = () => {
    setSearchKey((key) => key + 1)
    update(CLEARED_LIBRARY_UPGRADE_FILTERS)
  }

  const upgradesById =
    data.read.status === "ready" ? data.read.data.upgradesById : undefined
  const selected = upgradesById
    ? listedLibraryUpgrade(upgradesById, query.material)
    : undefined
  // A `?material=` the page doesn't list (unknown, or a placeholder) opens nothing: drop it.
  const unlistedMaterial =
    upgradesById !== undefined &&
    query.material !== "" &&
    selected === undefined
  useEffect(() => {
    if (unlistedMaterial) update({ material: "" })
  }, [unlistedMaterial, update])

  if (data.read.status === "error")
    return <LocalReadFailure retry={data.read.retry} />

  return (
    <div className="flex flex-col gap-4" data-testid="library-upgrades-page">
      <PageToolbar
        find={
          <div
            aria-label={t("upgrades.toolbar.label")}
            className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
            data-testid="library-upgrades-find"
            role="search"
          >
            <SearchField
              debounceMs={SEARCH_DELAY_MS}
              key={searchKey}
              label={t("upgrades.toolbar.search")}
              onChange={setSearch}
              testId="library-upgrades-search"
              value={query.q}
            />
            <FiltersControl
              count={activeLibraryUpgradeFilterCount(query)}
              onClear={() => update({ rarity: [], stat: [], kind: "all" })}
              size="compact"
              testId="library-upgrades-filters"
            >
              <UpgradeFilterFields query={query} update={update} />
            </FiltersControl>
            {libraryUpgradesQueryNarrows(query) ? (
              <Button onClick={clear} variant="ghost">
                <X aria-hidden />
                {t("upgrades.toolbar.clearFilters")}
              </Button>
            ) : null}
          </div>
        }
        testId="library-upgrades-toolbar"
        view={
          <GroupByControl
            onValueChange={(group) => update({ group })}
            options={LIBRARY_UPGRADE_GROUPS.map((group) => ({
              value: group,
              label: t(`upgrades.toolbar.groups.${group}`),
            }))}
            testId="library-upgrades-group-by"
            value={query.group}
          />
        }
      />
      {data.read.status === "loading" ? (
        <Skeleton className="h-64 w-full" />
      ) : groups.length === 0 ? (
        <EmptyState
          actions={
            <Button onClick={clear} variant="outline">
              {libraryUpgradesQueryNarrows({ ...query, q: "" })
                ? t("upgrades.toolbar.clearFilters")
                : t("upgrades.noMatch.clearSearch")}
            </Button>
          }
          description={t("upgrades.noMatch.description")}
          testId="library-upgrades-no-match"
          title={t("upgrades.noMatch.title")}
          variant="no-match"
        />
      ) : (
        <div
          className="flex flex-col gap-4"
          data-testid="library-upgrades-list"
        >
          {groups.map((group) => (
            <section className="flex flex-col gap-2" key={group.key}>
              {query.group === "none" ? null : (
                <GroupDivider
                  count={group.upgrades.length}
                  groupKey={group.key}
                  kind={query.group}
                />
              )}
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
                {group.upgrades.map((upgrade) => (
                  <li key={upgrade.id}>
                    <UpgradeTile
                      name={name(upgrade.id, upgrade.label)}
                      onOpen={(button) => {
                        opener.current = { button, id: upgrade.id }
                        update({ material: upgrade.id })
                      }}
                      upgrade={upgrade}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      <UpgradeDetailsDialog
        battles={data.battles}
        battlesById={data.battlesById}
        name={name}
        onCloseAutoFocus={(event) => {
          // Opened from state, not a Radix trigger: hand focus back to the tile.
          const from = opener.current
          opener.current = null
          if (!from?.button.isConnected) return
          event.preventDefault()
          from.button.focus()
        }}
        onOpenChange={(open) => {
          if (open) return
          // Details opened another way (search, a link) don't return focus to an older tile.
          if (opener.current?.id !== query.material) opener.current = null
          update({ material: "" })
        }}
        upgrade={selected}
        upgradesById={upgradesById}
      />
    </div>
  )
}

function GroupDivider({
  kind,
  groupKey,
  count,
}: {
  kind: "rarity" | "stat"
  groupKey: string
  count: number
}) {
  const { t } = useTranslation(["inventory", "progression"])
  const label =
    kind === "rarity"
      ? t(`progression:rarities.${groupKey}`, { defaultValue: groupKey })
      : t(`upgrades.stats.${groupKey}`, { defaultValue: groupKey })
  return (
    <ListDivider
      aria-label={label}
      heading="h2"
      icon={
        kind === "rarity" ? (
          <RarityIcon rarity={groupKey as Rarity} />
        ) : (
          optionIcon(STAT_ICONS[groupKey])
        )
      }
      label={
        <span className="flex items-center gap-2">
          {label}
          <CountBadge count={count} />
        </span>
      }
    />
  )
}

/** A material's icon on its rarity frame and its name; opens its details. */
function UpgradeTile({
  upgrade,
  name,
  onOpen,
}: {
  upgrade: UpgradeWithFarmLocations
  name: string
  onOpen: (button: HTMLElement) => void
}) {
  return (
    <Pressable
      aria-haspopup="dialog"
      className="flex size-full flex-col items-center gap-1 rounded-lg border bg-card p-2 text-center"
      data-testid="library-upgrade-tile"
      data-upgrade-id={upgrade.id}
      onClick={(event) => onOpen(event.currentTarget)}
    >
      <UpgradeIcon
        crafted={upgrade.crafted}
        id={upgrade.id}
        rarity={upgrade.rarity}
        size="icon-2xl"
      />
      <TruncatedText className="text-xs" lines={2}>
        {name}
      </TruncatedText>
    </Pressable>
  )
}

/** Rarity and Stat (several at once) and Kind (basic or crafted). */
function UpgradeFilterFields({
  query,
  update,
}: {
  query: LibraryUpgradesQuery
  update: (patch: Partial<LibraryUpgradesQuery>) => void
}) {
  const { t } = useTranslation(["inventory", "progression"])
  return (
    <div className="grid gap-3" data-testid="library-upgrades-filter-fields">
      <FilterField icon="rarity" label={t("upgrades.toolbar.rarity")}>
        <MultiSelect
          clearLabel={t("upgrades.toolbar.clearRarities")}
          data-testid="library-upgrades-rarity-filter"
          label={t("upgrades.toolbar.rarity")}
          onChange={(rarity) => update({ rarity })}
          options={rarityOrder.map((rarity) => ({
            value: rarity,
            label: t(`progression:rarities.${rarity}`, {
              defaultValue: rarity,
            }),
            icon: optionIcon(rarityIcon(rarity)),
          }))}
          placeholder={t("upgrades.toolbar.allRarities")}
          value={query.rarity}
        />
      </FilterField>
      <FilterField icon="upgradeStat" label={t("upgrades.toolbar.stat")}>
        <MultiSelect
          clearLabel={t("upgrades.toolbar.clearStats")}
          data-testid="library-upgrades-stat-filter"
          label={t("upgrades.toolbar.stat")}
          onChange={(stat) => update({ stat })}
          options={UPGRADE_STATS.map((stat) => ({
            value: stat,
            label: t(`upgrades.stats.${stat}`),
            icon: optionIcon(STAT_ICONS[stat]),
          }))}
          placeholder={t("upgrades.toolbar.allStats")}
          value={query.stat}
        />
      </FilterField>
      <FilterField icon="upgradeKind" label={t("upgrades.toolbar.kind")}>
        {({ id }) => (
          <Select
            onValueChange={(value) => {
              const kind = LIBRARY_UPGRADE_KINDS.find((k) => k === value)
              if (kind) update({ kind })
            }}
            value={query.kind}
          >
            <SelectTrigger className="w-full" id={id}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="start" position="popper">
              {LIBRARY_UPGRADE_KINDS.map((kind) => (
                <SelectItem key={kind} value={kind}>
                  <span className="flex items-center gap-2">
                    {kind === "crafted"
                      ? optionIcon(UpgradeIcons.craftedBadge)
                      : null}
                    {kind === "all"
                      ? t("upgrades.toolbar.allKinds")
                      : t(`upgrades.toolbar.kinds.${kind}`)}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </FilterField>
    </div>
  )
}
