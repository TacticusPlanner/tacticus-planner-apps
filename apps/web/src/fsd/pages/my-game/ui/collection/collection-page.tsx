import { useMemo, useState } from "react"
import { useIsAuthenticated } from "@azure/msal-react"
import { useLocation } from "react-router"
import {
  AlertTriangle,
  History,
  ListChecks,
  LogIn,
  RefreshCw,
} from "lucide-react"
import { useTranslation } from "react-i18next"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { Button } from "@workspace/ui/components/button"
import { Spinner } from "@workspace/ui/components/spinner"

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

import type { CollectionRosterState } from "../../model/collection-view"
import {
  toBulkGoalUnit,
  useCollectionSelection,
  opensInSelectMode,
} from "../../model/collection-selection"
import { collectionOrigins, listedUnits } from "../../model/collection-origins"
import { useCollectionQuery } from "../../model/use-collection-query"
import { useCollectionView } from "../../model/use-collection-view"
import { useCollectionGoals } from "../../model/use-collection-goals"
import { useCollectionTeams } from "../../model/use-collection-teams"
import { COMPARE_CURRENT } from "../../model/compare-query"
import { useCollectionCompare } from "../../model/use-collection-compare"
import { useCompareQuery } from "../../model/use-compare-query"
import { useCollectionTutorial } from "./collection.tutorial"
import {
  AllHidden,
  CollectionSkeleton,
  CollectionUnits,
  NoMatches,
} from "./collection-units"
import { CollectionExportButton } from "./collection-export-button"
import { CollectionSelectBar } from "./collection-select-bar"
import { ShareRosterButton } from "./share-roster-button"
import { CollectionToolbar } from "./collection-toolbar"
import { SnapshotsMenu } from "./compare/compare-bar"
import { CompareSection } from "./compare/compare-section"
import { ManageSnapshotsSheet } from "./compare/manage-snapshots-sheet"
import { TakeSnapshotDialog } from "./compare/take-snapshot-dialog"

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
  const goals = useCollectionGoals()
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
  const state = useCollectionView(viewQuery, toRoster, teams.state, goals)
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
  const origins = useMemo(() => collectionOrigins(listedUnits(view)), [view])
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
        offerHasGoals={goals.status === "ready"}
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
              <ShareRosterButton rosterAvailable={rosterAvailable} />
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
