import { useMemo } from "react"
import type { ReactNode } from "react"
import { Link, useParams } from "react-router"
import { AlertTriangle, Link2Off, RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"

import { useSharedRoster } from "@/entities/account"
import type { SharedRoster } from "@/entities/account"
import { useUnitFilterOptions } from "@/features/unit-filters"
import type { UnitFilterOptions } from "@/features/unit-filters"
import { formatRelativeTime, useNow } from "@/shared/lib"
import { EmptyState, ErrorAlert } from "@/shared/ui"
import { PageContainer } from "@/widgets/page-container"

import { useCollectionSelection } from "../../model/collection-selection"
import {
  asSharedCollectionRoster,
  sharedRosterFailure,
  sharedRosterQuery,
} from "../../model/shared-roster"
import { useCollectionQuery } from "../../model/use-collection-query"
import { useCollectionView } from "../../model/use-collection-view"
import { CollectionToolbar } from "../collection/collection-toolbar"
import {
  AllHidden,
  CollectionSkeleton,
  CollectionUnits,
  NoMatches,
} from "../collection/collection-units"
import { useNoIndex } from "./use-no-index"

const EMPTY_OPTIONS: UnitFilterOptions = {
  factions: [],
  hits: [],
  movements: [],
  ranges: [],
  damageTypes: [],
  traits: [],
  shardSources: [],
}
const NO_TEAM_IDS: readonly string[] = []
const MINUTE_MS = 60_000

/**
 * A roster shared by link (`/shared/roster/:token`): the owner's live synced roster in the
 * Collection list, read-only, for anyone with the link, signed in or not. Search, filters, layout,
 * grouping and sort work as on Collection; quick filters, teams, selection and snapshots are left
 * out, since they read or change the viewer's own data.
 */
export function SharedRosterPage() {
  useNoIndex()
  const { token = "" } = useParams()

  // Same frame as Collection (see `MyGameLayout`): full width, tighter side padding on phones.
  return (
    <PageContainer className="max-w-none max-sm:px-2">
      <SharedRosterContent token={token} />
    </PageContainer>
  )
}

function SharedRosterContent({ token }: { token: string }) {
  const { t } = useTranslation("common")
  const shared = useSharedRoster(token)

  if (shared.isPending) return <CollectionSkeleton />
  // A failed first read has nothing to show; a link turned off since it loaded stops showing at
  // once. Any other failed refresh keeps the roster that loaded, with the error above it.
  const failure = shared.isError ? sharedRosterFailure(shared.error) : null
  if (shared.isError && (!shared.data || failure?.kind === "notFound")) {
    return (
      <SharedRosterError
        error={shared.error}
        errorAt={shared.errorUpdatedAt}
        retrying={shared.isFetching}
        onRetry={() => void shared.refetch()}
      />
    )
  }
  return (
    <SharedRosterList
      shared={shared.data}
      refreshError={
        failure ? (
          <ErrorAlert
            retryLabel={t("myGame.sharedRoster.retry")}
            testId="shared-roster-refresh-failed"
            onRetry={() => void shared.refetch()}
          >
            {t("myGame.sharedRoster.refreshFailed")}
          </ErrorAlert>
        ) : null
      }
    />
  )
}

function SharedRosterList({
  shared,
  refreshError,
}: {
  shared: SharedRoster
  refreshError: ReactNode
}) {
  const { t } = useTranslation("common")
  const options = useUnitFilterOptions()
  // The viewer's remembered Collection settings apply, but changes here are not remembered.
  const { query, update, clear } = useCollectionQuery(options, NO_TEAM_IDS, {
    persist: false,
  })
  const viewQuery = useMemo(() => sharedRosterQuery(query), [query])
  const roster = useMemo(() => asSharedCollectionRoster(shared), [shared])
  const state = useCollectionView(viewQuery, roster)
  const selection = useCollectionSelection(false)

  if (state.status === "loading") return <CollectionSkeleton />
  if (state.status === "catalogError") {
    return (
      <EmptyState
        actions={
          <Button variant="outline" onClick={state.retry}>
            <RefreshCw aria-hidden />
            {t("myGame.sharedRoster.retry")}
          </Button>
        }
        description={t("myGame.collection.catalogErrorBody")}
        icon={AlertTriangle}
        testId="shared-roster-catalog-error"
        title={t("myGame.collection.catalogErrorTitle")}
      />
    )
  }

  const listed = state.view
  return (
    <div className="space-y-6" data-testid="shared-roster-page">
      <SharedRosterIntro shared={shared} />
      {refreshError}
      <CollectionToolbar
        query={listed.query}
        update={update}
        clear={clear}
        options={options ?? EMPTY_OPTIONS}
        rosterAvailable
        teams={[]}
        quickFilters={state.quickFilters}
        onRetry={state.retry}
        hideQuickFilters
      />
      {listed.total > 0 ? (
        <p
          className="text-sm text-muted-foreground tabular-nums"
          data-testid="shared-roster-summary"
        >
          {t("myGame.sharedRoster.summary", {
            owned: listed.owned,
            total: listed.total,
          })}
        </p>
      ) : null}
      {listed.groups.length > 0 ? (
        <CollectionUnits
          view={listed}
          showOwned
          alwaysSelectable={false}
          // Plain tiles: a unit's Library page shows the viewer's own unit, not the owner's.
          origins={null}
          selection={selection}
        />
      ) : listed.total > 0 ? (
        <AllHidden
          filtered={listed.filtered}
          onClear={clear}
          onShowUnowned={() => update({ hideUnowned: false })}
        />
      ) : (
        <NoMatches onClear={clear} />
      )}
    </div>
  )
}

/** Whose roster this is, when it last synced, and that it is read-only. */
function SharedRosterIntro({ shared }: { shared: SharedRoster }) {
  const { t, i18n } = useTranslation("common")
  const now = useNow(MINUTE_MS)
  const name = shared.playerName.trim()

  return (
    <div className="flex flex-col gap-1" data-testid="shared-roster-intro">
      {name ? (
        <h2 className="text-lg font-semibold">
          {t("myGame.sharedRoster.heading", { name })}
        </h2>
      ) : null}
      <p className="text-sm text-muted-foreground">
        {t("myGame.sharedRoster.synced", {
          time: formatRelativeTime(
            Date.parse(shared.syncedAt),
            i18n.language,
            now
          ),
        })}
        {" · "}
        {t("myGame.sharedRoster.readOnly")}
      </p>
    </div>
  )
}

function SharedRosterError({
  error,
  errorAt,
  retrying,
  onRetry,
}: {
  error: unknown
  /** When this error arrived (`errorUpdatedAt`), so a later 429 restarts the countdown. */
  errorAt: number
  retrying: boolean
  onRetry: () => void
}) {
  const { t } = useTranslation("common")
  const failure = sharedRosterFailure(error)

  if (failure.kind === "notFound") {
    return (
      <EmptyState
        actions={
          <Button asChild variant="outline">
            <Link to="/my-game/collection">
              {t("myGame.sharedRoster.openCollection")}
            </Link>
          </Button>
        }
        description={t("myGame.sharedRoster.notFoundBody")}
        icon={Link2Off}
        testId="shared-roster-not-found"
        title={t("myGame.sharedRoster.notFoundTitle")}
      />
    )
  }

  const retry = (
    <Button disabled={retrying} variant="outline" onClick={onRetry}>
      <RefreshCw aria-hidden />
      {t("myGame.sharedRoster.retry")}
    </Button>
  )
  if (failure.kind === "rateLimited") {
    return (
      <RateLimited
        action={retry}
        retryAt={
          failure.retryAfterSeconds === undefined
            ? null
            : errorAt + failure.retryAfterSeconds * 1000
        }
      />
    )
  }
  return (
    <EmptyState
      actions={retry}
      description={t("myGame.sharedRoster.failedBody")}
      icon={AlertTriangle}
      testId="shared-roster-failed"
      title={t("myGame.sharedRoster.failedTitle")}
    />
  )
}

/** Too many shared roster reads from this client: when to try again, from the 429's Retry-After,
 *  counted from when that answer arrived. */
function RateLimited({
  action,
  retryAt,
}: {
  action: ReactNode
  retryAt: number | null
}) {
  const { t, i18n } = useTranslation("common")
  const now = useNow(MINUTE_MS)

  return (
    <EmptyState
      actions={action}
      description={
        retryAt === null || retryAt <= now
          ? t("myGame.sharedRoster.rateLimitedSoon")
          : t("myGame.sharedRoster.rateLimitedBody", {
              time: formatRelativeTime(retryAt, i18n.language, now),
            })
      }
      icon={AlertTriangle}
      testId="shared-roster-rate-limited"
      title={t("myGame.sharedRoster.rateLimitedTitle")}
    />
  )
}
