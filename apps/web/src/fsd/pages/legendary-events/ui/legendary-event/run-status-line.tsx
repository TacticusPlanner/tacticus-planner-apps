import { useTranslation } from "react-i18next"
import { legendaryEventResourceIcon } from "@workspace/game-catalog"
import { ArrowRight } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"

import type { LegendaryEvent } from "@/entities/legendary-event"
import { RunInputsDrawer } from "@/features/legendary-event-plan"
import { formatEventCountdown, numberFormat } from "@/shared/lib"
import { EntityIcon } from "@/shared/ui"

import type {
  RunInputsViewModel,
  RunStatusViewModel,
} from "../../model/legendary-event/legendary-event-page.view-model"

/**
 * The run tab's one-line run status (audit X2: one home per figure): tokens and points from the
 * last sync, the Inputs drawer (needed mid-run) and a button to the full Run status on Overview.
 */
export function RunStatusLine({
  event,
  runStatus,
  runInputs,
  nowMs,
  isMobile,
  onOpenOverview,
}: {
  event: Pick<LegendaryEvent, "id" | "regularMissions" | "premiumMissions">
  runStatus: RunStatusViewModel
  runInputs: RunInputsViewModel
  nowMs: number
  isMobile: boolean
  onOpenOverview: () => void
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const values = (() => {
    if (runStatus.kind === "loading") {
      return <Skeleton className="h-5 w-48" data-testid="run-status-loading" />
    }
    if (runStatus.kind !== "synced") {
      return (
        <span className="text-muted-foreground">
          {t(
            runStatus.kind === "noEntry"
              ? "runStatus.noEntry"
              : "runStatus.syncedUnavailable"
          )}
        </span>
      )
    }
    const { tokens } = runStatus
    const tokensText = tokens
      ? t("tokens", { current: tokens.current, max: tokens.max })
      : null
    return (
      <>
        {tokens && tokensText ? (
          <span
            className="inline-flex items-center gap-1.5"
            data-testid="run-status-tokens"
          >
            <EntityIcon
              alt=""
              size="icon"
              src={legendaryEventResourceIcon("tokens")}
            />
            {tokens.next === null
              ? tokensText
              : tokens.next.kind === "due"
                ? t("runStatus.tokensDue", { tokens: tokensText })
                : t("runStatus.tokensNext", {
                    tokens: tokensText,
                    when: formatEventCountdown(
                      tokens.next.targetMs,
                      nowMs,
                      i18n.language
                    ),
                  })}
          </span>
        ) : null}
        <span
          className="inline-flex items-center gap-1.5"
          data-testid="run-status-points"
        >
          <EntityIcon
            alt=""
            size="icon"
            src={legendaryEventResourceIcon("points")}
          />
          {t("points", { points: number.format(runStatus.points) })}
        </span>
      </>
    )
  })()
  return (
    <section
      aria-label={t("runStatus.title")}
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm"
      data-testid="legendary-event-run-status-line"
      id="le-run-status"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
        {values}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {runInputs.enabled ? (
          <RunInputsDrawer
            event={event}
            isMobile={isMobile}
            runs={runInputs.runs}
          />
        ) : null}
        <Button
          data-testid="run-status-open-overview"
          onClick={onOpenOverview}
          type="button"
          variant="outline"
        >
          {t("runStatus.title")}
          <ArrowRight aria-hidden="true" />
        </Button>
      </div>
    </section>
  )
}
