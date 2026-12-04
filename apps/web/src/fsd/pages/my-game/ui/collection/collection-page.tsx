import { useMemo, useState } from "react"
import { useIsAuthenticated } from "@azure/msal-react"
import { useLocation } from "react-router"
import {
  AlertTriangle,
  Eye,
  EyeOff,
  History,
  ListChecks,
  LogIn,
  RefreshCw,
  X,
} from "lucide-react"
import { useTranslation } from "react-i18next"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Spinner } from "@workspace/ui/components/spinner"

import { unitLibraryPath, unitOriginState, UnitTile } from "@/entities/unit"
import type { UnitKind, UnitTileUnit } from "@/entities/unit"
import {
  formatRosterSourceId,
  useRosterSnapshots,
} from "@/entities/roster-snapshot"
import { BulkGoalDialog } from "@/features/goal-planning"
import { usePlayerDataSyncStatus } from "@/features/player-data-sync"
import { useUnitFilterOptions } from "@/features/unit-filters"
import type { UnitFilterOptions } from "@/features/unit-filters"
import { useSignInRedirect } from "@/shared/auth"
import { useTourPageSteps } from "@/shared/tour"
import { EmptyState } from "@/shared/ui"

import type {
  CollectionFactionGroup,
  CollectionListedUnit,
  CollectionRosterState,
  CollectionTierSection,
  CollectionView,
} from "../../model/collection-view"
import {
  toBulkGoalUnit,
  useCollectionSelection,
  opensInSelectMode,
} from "../../model/collection-selection"
import type { CollectionSelection } from "../../model/collection-selection"
import { useCollectionQuery } from "../../model/use-collection-query"
import { useCollectionView } from "../../model/use-collection-view"
import { useCollectionTeams } from "../../model/use-collection-teams"
import { COMPARE_CURRENT } from "../../model/compare-query"
import { useCollectionCompare } from "../../model/use-collection-compare"
import { useCompareQuery } from "../../model/use-compare-query"
import { useCollectionTutorial } from "./collection.tutorial"
import {
  CollectionRoster,
  CollectionRosterList,
  CollectionRosterTiers,
} from "./collection-roster"
import { CollectionExportButton } from "./collection-export-button"
import { CollectionSelectBar } from "./collection-select-bar"
import { CollectionToolbar } from "./collection-toolbar"
import { SnapshotsMenu } from "./compare/compare-bar"
import { CompareSection } from "./compare/compare-section"
import { ManageSnapshotsSheet } from "./compare/manage-snapshots-sheet"
import { TakeSnapshotDialog } from "./compare/take-snapshot-dialog"
import { FactionHeader } from "./faction-header"
import { SelectableUnit } from "./selectable-unit"
import { TierSection } from "./tier-section"

// Before the catalog is read the toolbar is hidden anyway; this only keeps its props total.
const EMPTY_OPTIONS: UnitFilterOptions = {
  factions: [],
  hits: [],
  movements: [],
  ranges: [],
  damageTypes: [],
  traits: [],
  shardSources: [],
}

// Equal-width faction cards that add a column as the window widens; rows stretch so cards in a row
// share one height. Inside a card, fixed unit slots (5 on mobile, 7 on desktop) line portraits up
// across cards - no current faction has more than seven units, so each fits one desktop row.
const factionGrid =
  "grid items-stretch gap-2.5 sm:gap-3 grid-cols-[repeat(auto-fill,minmax(min(30rem,100%),1fr))]"
const unitSlots =
  "grid grid-cols-5 gap-x-1.5 gap-y-3 px-2 pt-3 pb-2.5 md:grid-cols-7"
// Without faction groups: one card of slots about as wide as a faction card's; a tier section is
// such a card under its header.
const flowingSlots =
  "grid gap-x-1.5 gap-y-3 px-2 pt-3 pb-2.5 [grid-template-columns:repeat(auto-fill,minmax(4.25rem,1fr))]"
const ungroupedSlots = `${flowingSlots} rounded-lg border bg-card`

/**
 * My Game's Collection: every catalog unit grouped by faction, owned units with their synced
 * progression and the rest greyed out. Without a roster (signed out, not synced yet, or unreadable)
 * the whole catalog shows greyed out under a prompt explaining how to see it. A toolbar searches,
 * sorts and filters the list, switches between the Cards and Roster views and can list every unit
 * across factions instead of by faction; its state lives in the URL. Laid out per the design handoff (tacticus-planner-docs/ux/wireframes/collection-handoff.md).
 */
export function CollectionPage() {
  const { t } = useTranslation("common")
  const options = useUnitFilterOptions()
  const teams = useCollectionTeams()
  const { query, update, clear } = useCollectionQuery(options, teams.ids)
  const isAuthenticated = useIsAuthenticated()
  const isMobile = useIsMobile()
  const compareQuery = useCompareQuery()
  const { state: compare, toRoster } = useCollectionCompare(compareQuery)
  const snapshots = useRosterSnapshots(isAuthenticated)
  const [takeOpen, setTakeOpen] = useState(false)
  const [manageOpen, setManageOpen] = useState(false)
  const [bulkOpen, setBulkOpen] = useState(false)
  const location = useLocation()
  const selection = useCollectionSelection(
    opensInSelectMode(location.state, isAuthenticated)
  )
  const comparing = compare.mode !== "off" && compare.mode !== "guest"
  // Turning Compare on ends select mode and discards the selection.
  if (comparing && (selection.active || selection.selected.size > 0))
    selection.end()
  const bulkUnits = useMemo(
    () => [...selection.selected.values()].map(toBulkGoalUnit),
    [selection.selected]
  )
  // Compare's non-gain orders are Collection sorts on the "to" state, so they sort the list.
  const compareOrder = compareQuery.query.order
  const viewQuery = useMemo(
    () =>
      comparing && compareOrder !== "gain"
        ? { ...query, sort: compareOrder }
        : query,
    [comparing, compareOrder, query]
  )
  const state = useCollectionView(viewQuery, toRoster, teams.state)
  // Compare mode replaces the list, so the list's tour steps are off while it is on.
  const listing = !comparing && state.status === "ready"
  const hasGroups = listing && state.view.groups.length > 0
  // Shown even when Hide unowned hides every unit: the counts still include them.
  const hasSummary =
    listing && state.view.rosterState === "available" && state.view.total > 0
  const hasOwned = listing && state.view.owned > 0
  // What is listed, not what is counted: Hide unowned keeps unowned units in the counts.
  const hasUnowned =
    listing &&
    state.view.units.some((entry) => entry.unit.data.state !== "owned")
  const applied = state.status === "ready" ? state.view.query : query
  const grouped = applied.group === "faction"
  const tiered = applied.group === "tier"
  useTourPageSteps(
    useCollectionTutorial({
      view: applied.view,
      grouped,
      hasSummary,
      hasGroups,
      hasOwned,
      hasUnowned,
      hasSnapshotActions: isAuthenticated,
      compareReady: compare.mode === "ready",
      // The desktop Roster has no Select units: its rows always carry checkboxes.
      hasSelectToggle:
        hasSummary &&
        isAuthenticated &&
        !selection.active &&
        (applied.view !== "roster" || isMobile),
    })
  )
  const view = state.status === "ready" ? state.view : undefined
  // The order the page shows: faction group by faction group, tier section by tier section, or the
  // one ungrouped list.
  const origins = useMemo(
    () =>
      collectionOrigins(
        !view
          ? []
          : grouped
            ? view.groups.flatMap((group) => group.units)
            : (tiered
                ? view.tiers.flatMap((section) => section.units)
                : view.units
              ).map((entry) => entry.unit)
      ),
    [view, grouped, tiered]
  )
  // Compare lists every unit in one list, in the sort's order without faction grouping.
  const compareUnits = useMemo(
    () => view?.units.map((entry) => entry.unit) ?? [],
    [view]
  )
  const usage = snapshots.data
    ? { count: snapshots.data.count, limit: snapshots.data.limit }
    : null

  if (state.status === "loading") {
    return <CollectionSkeleton />
  }

  if (state.status === "catalogError") {
    return (
      <Alert variant="destructive" data-testid="collection-catalog-error">
        <AlertTriangle />
        <AlertTitle>{t("myGame.collection.catalogErrorTitle")}</AlertTitle>
        <AlertDescription>
          <p>{t("myGame.collection.catalogErrorBody")}</p>
          <Button variant="outline" size="sm" onClick={state.retry}>
            {t("myGame.collection.retry")}
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  const { quickFilters, retry } = state
  const listed = state.view
  const rosterAvailable = listed.rosterState === "available"
  // The desktop Roster keeps a checkbox on every row, like the Goals table: no select mode there,
  // and its bar shows once something is picked.
  const rosterSelectable =
    isAuthenticated &&
    !isMobile &&
    !comparing &&
    rosterAvailable &&
    listed.total > 0 &&
    listed.query.view === "roster"
  // Select units sits in the toolbar while there are units to pick and select mode is off.
  const canSelect =
    !comparing &&
    !selection.active &&
    !rosterSelectable &&
    rosterAvailable &&
    listed.total > 0

  return (
    <div className="space-y-6" data-testid="collection-page">
      {listed.rosterState === "available" ? null : (
        <RosterPrompt rosterState={listed.rosterState} onRetry={retry} />
      )}
      <CollectionToolbar
        // The applied query: a value the page cannot apply yet (no roster, or a quick filter whose
        // data is missing) stays in the URL for later but is not shown as selected.
        query={listed.query}
        update={update}
        clear={clear}
        options={options ?? EMPTY_OPTIONS}
        rosterAvailable={rosterAvailable}
        teams={teams.offered}
        quickFilters={quickFilters}
        quickCounts={listed.quickCounts}
        onRetry={retry}
        findActions={
          isAuthenticated ? (
            <>
              {canSelect ? (
                <Button
                  data-testid="collection-select-toggle"
                  onClick={selection.start}
                  variant="outline"
                >
                  <ListChecks data-icon="inline-start" />
                  {t("myGame.collection.select.start")}
                </Button>
              ) : null}
              <SnapshotsMenu
                compareOn={comparing}
                onCompareChange={compareQuery.setEnabled}
                usage={usage}
                onTake={() => setTakeOpen(true)}
                onManage={() => setManageOpen(true)}
              />
              <CollectionExportButton rosterAvailable={rosterAvailable} />
            </>
          ) : null
        }
      />
      {isAuthenticated ? null : <SnapshotsSignInPrompt />}
      {comparing ? (
        <CompareSection
          state={compare}
          compare={compareQuery}
          units={compareUnits}
          filtered={listed.filtered}
          onTake={() => setTakeOpen(true)}
        />
      ) : null}
      {!comparing && rosterAvailable && listed.total > 0 ? (
        <p
          className="text-sm text-muted-foreground"
          data-testid="collection-summary"
        >
          {t(
            listed.filtered
              ? "myGame.collection.summaryFiltered"
              : "myGame.collection.summary",
            { owned: listed.owned, total: listed.total }
          )}
        </p>
      ) : null}
      {comparing || listed.groups.length === 0 ? null : (
        <CollectionUnits
          view={listed}
          showOwned={rosterAvailable}
          alwaysSelectable={rosterSelectable}
          origins={origins}
          selection={selection}
        />
      )}
      {comparing || listed.groups.length > 0 ? null : listed.total > 0 ? (
        <AllHidden
          filtered={listed.filtered}
          onClear={clear}
          onShowUnowned={() => update({ hideUnowned: false })}
        />
      ) : (
        <NoMatches onClear={clear} />
      )}
      {/* A pick survives a switch away from the Roster, so the bar stays while anything is picked. */}
      {(selection.active || selection.selected.size > 0) && !comparing ? (
        <CollectionSelectBar
          count={selection.selected.size}
          onSelectAll={() =>
            selection.addAll(listed.units.map((entry) => entry.unit))
          }
          onClear={selection.clear}
          onCreate={() => setBulkOpen(true)}
          onDone={selection.end}
        />
      ) : null}
      {isAuthenticated ? (
        <>
          <BulkGoalDialog
            open={bulkOpen}
            onOpenChange={setBulkOpen}
            units={bulkUnits}
            onRemoveUnit={selection.remove}
            onCreated={selection.end}
          />
          <TakeSnapshotDialog
            open={takeOpen}
            onOpenChange={setTakeOpen}
            count={usage?.count ?? 0}
            limit={usage?.limit ?? 0}
            onCompare={(snapshot) =>
              compareQuery.update({
                compare: formatRosterSourceId({
                  kind: "snapshot",
                  snapshotId: snapshot.id,
                }),
                to: COMPARE_CURRENT,
              })
            }
          />
          <ManageSnapshotsSheet
            open={manageOpen}
            onOpenChange={setManageOpen}
            list={snapshots.data}
          />
        </>
      ) : null}
    </div>
  )
}

/**
 * The listed units as the applied grouping lays them out: faction groups, tier sections or one
 * list across factions, each in the Cards or Roster view.
 */
function CollectionUnits({
  view,
  showOwned,
  alwaysSelectable,
  origins,
  selection,
}: {
  view: CollectionView
  showOwned: boolean
  /** The desktop Roster: every row carries its checkbox, with no select mode. */
  alwaysSelectable: boolean
  origins: Record<UnitKind, unknown>
  selection: CollectionSelection
}) {
  const roster = view.query.view === "roster"
  switch (view.query.group) {
    case "tier":
      return roster ? (
        <CollectionRosterTiers
          alwaysSelectable={alwaysSelectable}
          sections={view.tiers}
          origins={origins}
          selection={selection}
        />
      ) : (
        <TierCards
          sections={view.tiers}
          origins={origins}
          selection={selection}
        />
      )
    case "none":
      return roster ? (
        <CollectionRosterList
          alwaysSelectable={alwaysSelectable}
          units={view.units}
          origins={origins}
          selection={selection}
        />
      ) : (
        <UngroupedCards
          units={view.units}
          origins={origins}
          selection={selection}
        />
      )
    case "faction":
      return roster ? (
        <CollectionRoster
          alwaysSelectable={alwaysSelectable}
          groups={view.groups}
          showOwned={showOwned}
          origins={origins}
          selection={selection}
        />
      ) : (
        <div className={factionGrid}>
          {view.groups.map((group) => (
            <FactionGroupCard
              key={group.factionId}
              group={group}
              showOwned={showOwned}
              origins={origins}
              selection={selection}
            />
          ))}
        </div>
      )
  }
}

/** Shown to guests in place of Compare and Take snapshot (snapshots live in the account). */
function SnapshotsSignInPrompt() {
  const { t } = useTranslation("common")
  return (
    <p
      className="flex items-center gap-2 text-sm text-muted-foreground"
      data-testid="snapshots-sign-in-prompt"
    >
      <History aria-hidden className="size-icon shrink-0" />
      {t("myGame.collection.snapshots.signIn")}
    </p>
  )
}

/** Shown instead of a blank area when the search and filters match no unit. */
function NoMatches({ onClear }: { onClear: () => void }) {
  const { t } = useTranslation("common")

  return (
    <EmptyState
      actions={
        <Button variant="outline" onClick={onClear}>
          <X aria-hidden />
          {t("myGame.collection.toolbar.clearFilters")}
        </Button>
      }
      description={t("myGame.collection.empty.body")}
      testId="collection-empty"
      title={t("myGame.collection.empty.title")}
      variant="no-match"
    />
  )
}

/** Shown when units match but Hide unowned hides all of them, so turning it off is the way out. */
function AllHidden({
  filtered,
  onClear,
  onShowUnowned,
}: {
  filtered: boolean
  onClear: () => void
  onShowUnowned: () => void
}) {
  const { t } = useTranslation("common")

  return (
    <EmptyState
      actions={
        <>
          <Button variant="outline" onClick={onShowUnowned}>
            <Eye aria-hidden />
            {t("myGame.collection.empty.showUnowned")}
          </Button>
          {filtered ? (
            <Button variant="outline" onClick={onClear}>
              <X aria-hidden />
              {t("myGame.collection.toolbar.clearFilters")}
            </Button>
          ) : null}
        </>
      }
      description={t("myGame.collection.empty.hiddenBody")}
      icon={EyeOff}
      testId="collection-all-hidden"
      title={t("myGame.collection.empty.hiddenTitle")}
      variant="no-match"
    />
  )
}

/**
 * The history state each tile hands its unit page: Collection's order of the units of that kind, so
 * the page's prev/next walk Collection without stepping a character page onto a Machine of War.
 */
function collectionOrigins(
  units: readonly UnitTileUnit[]
): Record<UnitKind, unknown> {
  const ids = (kind: UnitKind) =>
    units.filter((unit) => unit.kind === kind).map((unit) => unit.unitId)
  return {
    character: unitOriginState({ kind: "collection", ids: ids("character") }),
    mow: unitOriginState({ kind: "collection", ids: ids("mow") }),
  }
}

/** The Cards view without faction groups: one grid of tiles, each showing its faction. */
function UngroupedCards({
  units,
  origins,
  selection,
}: {
  units: readonly CollectionListedUnit[]
  origins: Record<UnitKind, unknown>
  selection: CollectionSelection
}) {
  return (
    <ul className={ungroupedSlots} data-testid="collection-ungrouped">
      <ListedTiles units={units} origins={origins} selection={selection} />
    </ul>
  )
}

/** The Cards view in tier sections: one full-width card per tier, its tiles showing their faction. */
function TierCards({
  sections,
  origins,
  selection,
}: {
  sections: readonly CollectionTierSection[]
  origins: Record<UnitKind, unknown>
  selection: CollectionSelection
}) {
  return (
    <div className="flex flex-col gap-2.5 sm:gap-3">
      {sections.map((section) => (
        <TierSection
          key={section.id}
          section={section}
          testId="collection-tier-group"
        >
          <ul className={flowingSlots}>
            <ListedTiles
              units={section.units}
              origins={origins}
              selection={selection}
            />
          </ul>
        </TierSection>
      ))}
    </div>
  )
}

/** The tiles of a list across factions, each showing its faction. */
function ListedTiles({
  units,
  origins,
  selection,
}: {
  units: readonly CollectionListedUnit[]
  origins: Record<UnitKind, unknown>
  selection: CollectionSelection
}) {
  return (
    <>
      {units.map(({ unit, factionId, factionName }) => (
        <li key={`${unit.kind}:${unit.unitId}`} className="min-w-0">
          <SelectableUnit unit={unit} selection={selection}>
            <UnitTile
              unit={unit}
              faction={{ id: factionId, name: factionName }}
              link={{
                to: unitLibraryPath(unit.kind, unit.unitId),
                state: origins[unit.kind],
              }}
              testId={
                unit.data.state === "owned"
                  ? "collection-owned-tile"
                  : "collection-unowned-tile"
              }
            />
          </SelectableUnit>
        </li>
      ))}
    </>
  )
}

function FactionGroupCard({
  group,
  showOwned,
  origins,
  selection,
}: {
  group: CollectionFactionGroup
  showOwned: boolean
  origins: Record<UnitKind, unknown>
  selection: CollectionSelection
}) {
  return (
    <section
      aria-label={group.factionName}
      className="flex flex-col overflow-hidden rounded-lg border bg-card"
      data-testid="collection-faction-group"
      data-faction={group.factionId}
    >
      <FactionHeader group={group} showOwned={showOwned} />
      <ul className={unitSlots}>
        {group.units.map((unit) => (
          <li key={unit.unitId} className="min-w-0">
            <SelectableUnit unit={unit} selection={selection}>
              <UnitTile
                unit={unit}
                link={{
                  to: unitLibraryPath(unit.kind, unit.unitId),
                  state: origins[unit.kind],
                }}
                testId={
                  unit.data.state === "owned"
                    ? "collection-owned-tile"
                    : "collection-unowned-tile"
                }
              />
            </SelectableUnit>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Placeholder faction cards while the catalog loads; static under reduced motion. */
function CollectionSkeleton() {
  const { t } = useTranslation("common")

  return (
    <div className="space-y-6" data-testid="collection-loading">
      <p className="sr-only" role="status">
        {t("myGame.collection.loading")}
      </p>
      <div className={factionGrid} aria-busy="true">
        {Array.from({ length: 6 }, (_, card) => (
          <div key={card} className="overflow-hidden rounded-lg border bg-card">
            <Skeleton className="h-7.5 rounded-none motion-reduce:animate-none" />
            <div className={unitSlots}>
              {Array.from({ length: 5 }, (_, slot) => (
                <div key={slot} className="flex flex-col items-center gap-2">
                  <Skeleton className="aspect-square w-full max-w-18 rounded-full motion-reduce:animate-none" />
                  <Skeleton className="h-3 w-4/5 rounded-sm motion-reduce:animate-none" />
                  <Skeleton className="h-5 w-full rounded-sm motion-reduce:animate-none" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function RosterPrompt({
  rosterState,
  onRetry,
}: {
  rosterState: Exclude<CollectionRosterState, "available">
  onRetry: () => void
}) {
  const { t } = useTranslation(["common", "landing"])

  if (rosterState === "anonymous") {
    return (
      <Alert
        className="border-ring bg-info-bg"
        data-testid="collection-sign-in-prompt"
      >
        <LogIn />
        <AlertTitle>{t("myGame.collection.signInTitle")}</AlertTitle>
        <AlertDescription>
          <p>{t("myGame.collection.signInBody")}</p>
          <SignInButton />
        </AlertDescription>
      </Alert>
    )
  }

  if (rosterState === "notSynced") {
    return (
      <Alert
        className="border-ring bg-info-bg"
        data-testid="collection-sync-prompt"
      >
        <RefreshCw />
        <AlertTitle>{t("myGame.collection.syncTitle")}</AlertTitle>
        <AlertDescription>
          <p>{t("myGame.collection.syncBody")}</p>
          <SyncButton />
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <Alert variant="destructive" data-testid="collection-roster-error">
      <AlertTriangle />
      <AlertTitle>{t("myGame.collection.rosterErrorTitle")}</AlertTitle>
      <AlertDescription>
        <p>{t("myGame.collection.rosterErrorBody")}</p>
        <Button variant="outline" size="sm" onClick={onRetry}>
          {t("myGame.collection.retry")}
        </Button>
      </AlertDescription>
    </Alert>
  )
}

function SignInButton() {
  const { t } = useTranslation("common")
  const { checkingSignIn, disabled, signIn } = useSignInRedirect()

  return (
    <Button
      data-testid="collection-sign-in"
      disabled={disabled}
      onClick={signIn}
      size="sm"
    >
      {checkingSignIn
        ? t("auth.checkingSignIn")
        : t("myGame.collection.signIn")}
    </Button>
  )
}

function SyncButton() {
  const { t } = useTranslation("common")
  const { isSyncing, statusText, syncDisabled, syncNow } =
    usePlayerDataSyncStatus()

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        size="sm"
        onClick={() => syncNow()}
        disabled={syncDisabled}
        data-testid="collection-sync"
      >
        {isSyncing ? (
          <Spinner aria-hidden="true" />
        ) : (
          <RefreshCw aria-hidden="true" />
        )}
        {t("nav.syncWithTacticus")}
      </Button>
      <span className="text-xs text-muted-foreground" role="status">
        {statusText}
      </span>
    </div>
  )
}
