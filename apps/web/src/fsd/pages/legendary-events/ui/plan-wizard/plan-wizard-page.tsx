import { useState } from "react"
import { Link, useParams, useSearchParams } from "react-router"
import { useTranslation } from "react-i18next"
import { RefreshCw } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Spinner } from "@workspace/ui/components/spinner"

import { ASCENSION_STEPS } from "@/entities/legendary-event"
import type { AscensionStep } from "@/entities/legendary-event"
import { usePlayerDataSyncStatus } from "@/features/player-data-sync"
import { useSignInRedirect } from "@/shared/auth"
import { EmptyState, ErrorAlert } from "@/shared/ui"
import { useUnitName } from "@/shared/unit-name"

import { PlanWizard } from "./plan-wizard"
import type { PlanWizardEntry } from "./plan-wizard"
import { OtherEventLiveNotice } from "../shared/other-event-live-notice"
import { clearPlanDraft } from "../../model/plan-wizard/plan-draft-storage"
import { usePlanSource } from "../../model/plan-wizard/use-plan-source"

const ENTRIES: readonly string[] = ["overview", "plan", "suggestions", "home"]
const entryOf = (value: string | null): PlanWizardEntry =>
  value && ENTRIES.includes(value) ? (value as PlanWizardEntry) : "link"

const isAscensionStep = (value: string | null): value is AscensionStep =>
  (ASCENSION_STEPS as readonly (string | null)[]).includes(value)

/** `/legendary-events/:eventId/plan/edit` (spec: 1-click plan wizard page). `?target=` preselects a
 *  step; `?from=` names the entry point for analytics. Keyed by the event id so a new event starts a fresh draft. */
export function PlanWizardPage() {
  const { eventId = "" } = useParams()
  return <PlanWizardPageContent eventId={eventId} key={eventId} />
}

function PlanWizardPageContent({ eventId }: { eventId: string }) {
  const { t } = useTranslation("legendaryEvents")
  const [params, setParams] = useSearchParams()
  // Start over opens the wizard again, on an empty draft.
  const [opening, setOpening] = useState(0)
  const source = usePlanSource(eventId)
  const unitName = useUnitName()
  const target = params.get("target")
  const startOver = () => {
    clearPlanDraft()
    setOpening((current) => current + 1)
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete("step")
        return next
      },
      { replace: true }
    )
  }
  const backToEvent = (
    <Button asChild variant="outline">
      <Link to={`/legendary-events/${eventId}`}>
        {t("planWizard.states.backToEvent")}
      </Link>
    </Button>
  )

  switch (source.status) {
    case "loading":
    case "syncing":
      return (
        <div
          className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground"
          data-testid={`plan-wizard-${source.status}`}
          role="status"
        >
          <Spinner aria-hidden="true" />
          {t(`planWizard.states.${source.status}`)}
        </div>
      )
    case "notSynced":
      return (
        <EmptyState
          actions={<SyncAction />}
          description={t("planWizard.states.notSyncedDescription")}
          testId="plan-wizard-not-synced"
          title={t("planWizard.states.notSynced")}
        />
      )
    case "error":
      return (
        <ErrorAlert onRetry={source.retry} testId="plan-wizard-error">
          {t("planWizard.states.error")}
        </ErrorAlert>
      )
    case "missing":
      return (
        <EmptyState
          actions={
            <Button asChild variant="outline">
              <Link to="/legendary-events">
                {t("planWizard.states.backToEvents")}
              </Link>
            </Button>
          }
          testId="plan-wizard-missing"
          title={t("planWizard.states.missing")}
        />
      )
    case "signedOut":
      return (
        <EmptyState
          actions={<SignInAction />}
          testId="plan-wizard-signed-out"
          title={t("planWizard.states.signedOut")}
        />
      )
    case "finished":
      return (
        <EmptyState
          actions={backToEvent}
          testId="plan-wizard-finished"
          title={t("planWizard.states.finished")}
        />
      )
    case "noEstimates":
      return (
        <EmptyState
          actions={backToEvent}
          testId="plan-wizard-no-estimates"
          title={t("planWizard.states.noEstimatesMissing", {
            missing: source.missing
              .map((dataset) => t(`planWizard.states.datasets.${dataset}`))
              .join(", "),
          })}
        />
      )
    case "nothingToReach":
      return (
        <EmptyState
          actions={backToEvent}
          testId="plan-wizard-nothing-to-reach"
          title={t(`planWizard.states.nothingToReach.${source.reason}`, {
            name: unitName("Character", source.event.id),
          })}
        />
      )
    case "ready":
      return (
        <div className="flex min-w-0 flex-col gap-4">
          <OtherEventLiveNotice eventId={source.event.id} />
          <PlanWizard
            initialTarget={isAscensionStep(target) ? target : null}
            key={opening}
            onStartOver={startOver}
            openedFrom={entryOf(params.get("from"))}
            source={source}
          />
        </div>
      )
  }
}

function SignInAction() {
  const { t } = useTranslation("common")
  const { checkingSignIn, disabled, signIn } = useSignInRedirect()
  return (
    <Button disabled={disabled} onClick={signIn}>
      {t(checkingSignIn ? "auth.checkingSignIn" : "myGame.collection.signIn")}
    </Button>
  )
}

/** Sync with Tacticus and what the last sync said, for a roster that never arrived. */
function SyncAction() {
  const { t } = useTranslation("common")
  const { isSyncing, statusText, syncDisabled, syncNow } =
    usePlayerDataSyncStatus()
  return (
    <div className="flex flex-col items-center gap-2">
      <Button disabled={syncDisabled} onClick={() => syncNow()}>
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
