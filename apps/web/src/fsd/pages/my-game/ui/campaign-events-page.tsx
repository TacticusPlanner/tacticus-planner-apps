import { useMemo, useState } from "react"
import { Link } from "react-router"
import { useIsAuthenticated } from "@azure/msal-react"
import { useTranslation } from "react-i18next"
import { Accordion } from "@workspace/ui/components/accordion"
import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"

import {
  buildEffectiveCampaignEventProgress,
  campaignEventProgressQueries,
  playerDataOverrideKey,
  updateCampaignEventProgressOverrides,
} from "@/entities/player-data-override"
import type {
  CampaignEventProgressOverride,
  CampaignEventProgressOverrides,
} from "@/entities/player-data-override"
import { useSavedBattleProgress } from "@/features/daily-raids"
import { useRevisionedDraft } from "@/shared/api"
import { storedPreference, usePersistedSelection } from "@/shared/lib"
import {
  FILTER_CHIP_CLASS_NAME,
  PageToolbar,
  UnsavedChangesBar,
  UnsavedChangesGuard,
  PageLoading,
} from "@/shared/ui"

import {
  applyOverridePatch,
  buildEventViews,
  buildEvents,
  normalizeOverrides,
  summarizeEventType,
} from "../model/campaign-events.model"
import { useCampaignEventsData } from "../model/use-campaign-events-data"
import { useCampaignEventsTutorial } from "./campaign-events-page.tutorial"
import { CurrentEventCard, EventListItem } from "./event-card"
import type { PatchTrack } from "./event-track-editor"
import { ProgressSummary } from "./progress-summary"

type Message = { tone: "success" | "info" | "error"; key: MessageKey }
type MessageKey =
  | "progress.events.saved"
  | "progress.events.conflict"
  | "progress.events.saveError"

// Stored under its old "hide completed" name, so a choice made before the chip still holds.
const HIDE_COMPLETED_KEY = storedPreference(
  "progress",
  "campaignEventsHideCompleted"
)
const UNFINISHED_ONLY = "unfinishedOnly"
const isOnOff = (value: unknown): value is "on" | "off" =>
  value === "on" || value === "off"

const toDraft = (saved: CampaignEventProgressOverrides) =>
  normalizeOverrides(saved.progress)
const toPayload = (
  draft: CampaignEventProgressOverride[],
  saved: CampaignEventProgressOverrides
): CampaignEventProgressOverrides => ({
  progress: draft,
  revision: saved.revision,
})

export function CampaignEventsPage() {
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const loaded = useCampaignEventsData()
  const catalogData = loaded.status === "ready" ? loaded.data : undefined
  const overrides = useRevisionedDraft({
    query: campaignEventProgressQueries.current(),
    enabled: isAuthenticated,
    toDraft,
    toPayload,
    save: updateCampaignEventProgressOverrides,
    sharedRevisionKey: playerDataOverrideKey,
  })
  const battleProgress = useSavedBattleProgress()
  const [message, setMessage] = useState<Message | null>(null)
  const [hideCompleted, setHideCompleted] = usePersistedSelection(
    HIDE_COMPLETED_KEY,
    isOnOff,
    "off"
  )

  const events = useMemo(
    () => (catalogData ? buildEvents(catalogData) : []),
    [catalogData]
  )
  const views = useMemo(
    () =>
      buildEventViews(
        events,
        buildEffectiveCampaignEventProgress(
          // No synced chunk means the player has never synced — not a failure; every track then
          // shows "No synced data" and can still be set manually.
          catalogData?.synced ?? [],
          overrides.draft ?? []
        ),
        catalogData?.liveProgress?.activeCampaignEventId,
        battleProgress
      ),
    [events, catalogData, overrides.draft, battleProgress]
  )
  const allViews = views.current ? [views.current, ...views.list] : views.list
  const summaries = {
    standard: summarizeEventType(allViews, "Standard"),
    extremis: summarizeEventType(allViews, "Extremis"),
  }
  const listed =
    hideCompleted === "on"
      ? views.list.filter((view) => !view.completed)
      : views.list

  useCampaignEventsTutorial({
    hasCurrentEvent: Boolean(views.current),
    hasList: views.list.length > 0,
    firstListEventId: listed[0]?.event.definition.groupId,
  })

  // Only a first load with nothing saved replaces the page. A later query error (e.g. the reload
  // after a 409 failing) keeps the editors and any unsaved draft; save() reports it inline.
  const overridesUnavailable =
    overrides.query.isError && overrides.query.data === undefined
  if (overridesUnavailable || loaded.status === "error") return <LoadError />
  if (!catalogData || overrides.draft === undefined) return <PageLoading />

  const patch: PatchTrack = (groupId, type, value) => {
    overrides.update((draft) => applyOverridePatch(draft, groupId, type, value))
    setMessage(null)
  }

  const save = async () => {
    setMessage(null)
    const outcome = await overrides.save()
    setMessage(
      outcome === "saved"
        ? { tone: "success", key: "progress.events.saved" }
        : outcome === "conflict"
          ? { tone: "info", key: "progress.events.conflict" }
          : { tone: "error", key: "progress.events.saveError" }
    )
  }

  return (
    <div className="flex flex-col gap-6" data-testid="campaign-events-page">
      <CampaignEventsToolbar
        hasList={views.list.length > 0}
        unfinishedOnly={hideCompleted === "on"}
        onUnfinishedOnlyChange={(on) => setHideCompleted(on ? "on" : "off")}
      />
      {message ? (
        <Alert
          variant={message.tone === "error" ? "destructive" : "default"}
          data-testid="campaign-events-message"
        >
          <AlertDescription>{t(message.key)}</AlertDescription>
        </Alert>
      ) : null}

      {events.length === 0 ? (
        <p
          className="text-muted-foreground"
          data-testid="campaign-events-empty"
        >
          {t("progress.events.noEvents")}
        </p>
      ) : null}

      {events.length > 0 ? (
        <div
          className="flex flex-wrap gap-8"
          data-testid="campaign-events-summary"
        >
          <ProgressSummary
            label={t("progress.events.summary.standard")}
            testId="campaign-events-summary-Standard"
            {...summaries.standard}
          />
          <ProgressSummary
            label={t("progress.events.summary.extremis")}
            testId="campaign-events-summary-Extremis"
            {...summaries.extremis}
          />
        </div>
      ) : null}

      {views.current ? (
        <CurrentEventCard view={views.current} onPatch={patch} />
      ) : null}

      {views.list.length > 0 ? (
        <section className="space-y-3" data-testid="campaign-events-list">
          <div className="space-y-0.5">
            <h2 className="font-semibold">{t("progress.events.allEvents")}</h2>
            <p
              className="text-sm text-muted-foreground"
              data-testid="campaign-events-save-hint"
            >
              {t("progress.events.saveHint")}
            </p>
          </div>
          {listed.length > 0 ? (
            <Accordion type="multiple">
              {listed.map((view) => (
                <EventListItem
                  key={view.event.definition.groupId}
                  view={view}
                  onPatch={patch}
                />
              ))}
            </Accordion>
          ) : (
            <div
              className="flex flex-wrap items-center gap-3 rounded-xl border p-4 text-sm"
              data-testid="campaign-events-all-completed"
            >
              <span className="flex-1">
                {t("progress.events.allCompleted")}
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setHideCompleted("off")}
              >
                {t("progress.events.showCompleted")}
              </Button>
            </div>
          )}
        </section>
      ) : null}

      <UnsavedChangesBar
        open={overrides.isDirty}
        isSaving={overrides.isSaving}
        message={t("progress.events.unsaved.message")}
        saveLabel={t("progress.events.unsaved.save")}
        discardLabel={t("progress.events.unsaved.discard")}
        onSave={() => void save()}
        onDiscard={() => {
          overrides.discard()
          setMessage(null)
        }}
      />
      <UnsavedChangesGuard
        when={overrides.isDirty}
        title={t("progress.events.leave.title")}
        description={t("progress.events.leave.description")}
        stayLabel={t("progress.events.leave.stay")}
        leaveLabel={t("progress.events.leave.leave")}
      />
    </div>
  )
}

/** The page toolbar (ui-style-guide rule 2): the "Unfinished only" filter chip in the Find slot,
 *  shown while there is an event list to filter, then a text link to plan the events. */
function CampaignEventsToolbar({
  hasList,
  unfinishedOnly,
  onUnfinishedOnlyChange,
}: {
  hasList: boolean
  unfinishedOnly: boolean
  onUnfinishedOnlyChange: (on: boolean) => void
}) {
  const { t } = useTranslation()
  return (
    <PageToolbar
      find={
        <>
          {hasList ? (
            <ToggleGroup
              aria-label={t("progress.events.unfinishedOnly")}
              data-testid="hide-completed-toggle"
              onValueChange={(values) =>
                onUnfinishedOnlyChange(values.includes(UNFINISHED_ONLY))
              }
              size="sm"
              spacing={1}
              type="multiple"
              value={unfinishedOnly ? [UNFINISHED_ONLY] : []}
              variant="outline"
            >
              <ToggleGroupItem
                className={FILTER_CHIP_CLASS_NAME}
                data-testid="campaign-events-unfinished-only"
                value={UNFINISHED_ONLY}
              >
                {t("progress.events.unfinishedOnly")}
              </ToggleGroupItem>
            </ToggleGroup>
          ) : null}
          {/* A cross-page link, not this page's action: a text link at the end of Find. */}
          <Button asChild variant="link">
            <Link to="/plan/campaign-events">
              {t("progress.events.planEvents")}
            </Link>
          </Button>
        </>
      }
      testId="campaign-events-toolbar"
    />
  )
}

function LoadError() {
  const { t } = useTranslation()
  return (
    <Alert variant="destructive" data-testid="campaign-events-load-error">
      <AlertDescription>{t("progress.loadError")}</AlertDescription>
    </Alert>
  )
}
