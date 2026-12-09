import { useId } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Check } from "lucide-react"
import { Card, CardContent } from "@workspace/ui/components/card"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Spinner } from "@workspace/ui/components/spinner"
import { Textarea } from "@workspace/ui/components/textarea"

import { MAX_PLAN_NOTES_LENGTH } from "../model/plan-notes"
import { usePlanNotes } from "../model/use-plan-notes"
import { useNotesAutosave } from "../model/use-notes-autosave"
import type { NotesSaveStatus } from "../model/use-notes-autosave"
import { numberFormat } from "@/shared/lib"
import { ErrorAlert, InfoPopover, PageSection } from "@/shared/ui"

/** The character count shows only once the notes come near the limit. */
const COUNT_FROM = MAX_PLAN_NOTES_LENGTH * 0.9

/**
 * The event's personal notes (signed in): a text box saved with the plan, shown on the event
 * Overview. Notes save as they are typed (audit E5); a quiet line says when they are saved, and a
 * failed save keeps the draft so nothing typed is lost.
 */
export function PlanNotesCard({
  eventId,
  actions,
}: {
  eventId: string
  /** Beside the heading, e.g. Overview's "Go to Plan" (feedback Dec 9). */
  actions?: ReactNode
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const { enabled, state, notes, save } = usePlanNotes(eventId)
  const { value, status, change, flush } = useNotesAutosave(notes, save)
  const fieldId = useId()
  const hintId = useId()

  if (!enabled) return null
  const number = numberFormat(i18n.language)
  const showCount = value.length >= COUNT_FROM

  return (
    // The heading sits above the card, as every section's does (LE audit 2, X3).
    // What the notes are for sits behind the heading's info button (feedback Dec 9).
    <PageSection
      hint={
        <InfoPopover className="shrink-0" label={t("notes.info")}>
          <p>{t("notes.description")}</p>
        </InfoPopover>
      }
      actions={actions}
      testId="legendary-event-notes"
      title={<label htmlFor={fieldId}>{t("notes.title")}</label>}
    >
      <Card className="py-4">
        <CardContent className="flex flex-col gap-2">
          {state === "loading" ? (
            <Skeleton
              className="h-16 w-full rounded-2xl"
              data-testid="legendary-event-notes-loading"
            />
          ) : null}
          {state === "error" ? (
            <ErrorAlert testId="legendary-event-notes-error">
              {t("notes.loadError")}
            </ErrorAlert>
          ) : null}
          {state === "ready" ? (
            <>
              <Textarea
                aria-describedby={hintId}
                data-testid="legendary-event-notes-input"
                id={fieldId}
                maxLength={MAX_PLAN_NOTES_LENGTH}
                onBlur={flush}
                onChange={(event) => change(event.target.value)}
                placeholder={t("notes.placeholder")}
                value={value}
              />
              {/* No reserved height: takes no room until it has something to say (feedback Dec 9). */}
              <p
                aria-live="polite"
                className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground"
                data-status={status}
                data-testid="legendary-event-notes-status"
                id={hintId}
              >
                <SaveStatus status={status} />
                {showCount ? (
                  <span data-testid="legendary-event-notes-count">
                    {t("notes.count", {
                      length: number.format(value.length),
                      max: number.format(MAX_PLAN_NOTES_LENGTH),
                    })}
                  </span>
                ) : null}
              </p>
            </>
          ) : null}
        </CardContent>
      </Card>
    </PageSection>
  )
}

function SaveStatus({ status }: { status: NotesSaveStatus }) {
  const { t } = useTranslation("legendaryEvents")
  if (status === "saving") {
    return <Spinner aria-label={t("notes.saving")} className="size-icon-sm" />
  }
  if (status === "saved") {
    return (
      <span className="inline-flex items-center gap-1">
        <Check aria-hidden="true" className="size-icon-sm" />
        {t("notes.saved")}
      </span>
    )
  }
  if (status === "error") {
    return <span className="text-destructive">{t("notes.notSaved")}</span>
  }
  return null
}
