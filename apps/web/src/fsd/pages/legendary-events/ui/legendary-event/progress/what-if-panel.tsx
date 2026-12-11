import { useId, useState } from "react"
import { useTranslation } from "react-i18next"
import { ChevronUp } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { cn } from "@workspace/ui/lib/utils"

import { numberFormat } from "@/shared/lib"

import type {
  WhatIfSummary,
  WhatIfViewModel,
} from "../../../model/legendary-event/what-if.view-model"
import { GoalLine } from "../current-run-status"

/** The ticked battles' effect: each resource now and at the end of the run, before → with them
 *  (phones: the new value and the change), the next milestone and the character step line. */
function WhatIfDetails({
  summary,
  showMilestone = false,
}: {
  summary: WhatIfSummary
  /** The milestone line also on phones (the sheet's Details). */
  showMilestone?: boolean
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const change = (value: { from: number; to: number }) => {
    const delta = value.to - value.from
    return (
      <>
        {value.from === value.to ? (
          number.format(value.to)
        ) : (
          <>
            {/* Phones show the new value and the change only, so a row fits on one line. */}
            <span className="max-sm:hidden">
              {t("whatIf.change", {
                from: number.format(value.from),
                to: number.format(value.to),
              })}
            </span>
            <span className="sm:hidden">{number.format(value.to)}</span>
          </>
        )}
        {delta === 0 ? null : (
          <span className="ml-1 text-xs text-muted-foreground">
            {t(delta > 0 ? "whatIf.up" : "whatIf.down", {
              value: number.format(Math.abs(delta)),
            })}
          </span>
        )}
      </>
    )
  }
  const endLabel = summary.endRun
    ? summary.endRun.unknown
      ? t("runStatus.current.endNext")
      : t("runStatus.current.end", { run: summary.endRun.run })
    : null
  return (
    <>
      <table className="w-full" data-testid="what-if-table">
        <thead>
          <tr className="text-xs text-muted-foreground">
            <th className="pb-1 text-left font-normal">
              <span className="sr-only">{t("runStatus.current.resource")}</span>
            </th>
            <th className="pb-1 text-right font-normal">
              {t("runStatus.current.now")}
            </th>
            {endLabel ? (
              <th className="pb-1 text-right font-normal">{endLabel}</th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {summary.rows.map((row) => (
            <tr data-testid={`what-if-row-${row.key}`} key={row.key}>
              <th className="py-0.5 text-left font-normal" scope="row">
                {t(`runStatus.current.rows.${row.key}`)}
              </th>
              <td className="py-0.5 text-right whitespace-nowrap tabular-nums">
                {change(row.now)}
              </td>
              {endLabel ? (
                <td className="py-0.5 text-right whitespace-nowrap tabular-nums">
                  {row.end ? change(row.end) : "—"}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="flex flex-col gap-1">
        <li
          className={showMilestone ? undefined : "max-sm:hidden"}
          data-testid="what-if-milestone"
        >
          {summary.milestone
            ? t("runStatus.milestone", {
                points: number.format(summary.milestone.pointsToGo),
                milestone: summary.milestone.milestone,
                currency: number.format(summary.milestone.engramPayout),
              })
            : t("runStatus.noMilestone")}
        </li>
        {summary.goal ? (
          <GoalLine goal={summary.goal} testId="what-if-goal" />
        ) : null}
        {/* How the tokens are counted (feedback Dec 10). */}
        <li
          className="text-xs text-muted-foreground"
          data-testid="what-if-tokens-note"
        >
          {t("whatIf.tokensNote")}
        </li>
      </ul>
    </>
  )
}

/**
 * The what-if panel (spec: what-if on the run tab), pinned to the bottom of the screen while the
 * progress grid is in view: the ticked battles, each resource now and at the end of the run before
 * → with them, the next milestone (not on phones) and the character step line with them, and
 * Reset. Nothing here is saved.
 */
export function WhatIfPanel({ whatIf }: { whatIf: WhatIfViewModel }) {
  const { t } = useTranslation("legendaryEvents")
  const isMobile = useIsMobile()
  const { summary } = whatIf
  return (
    <div
      aria-live="polite"
      className={cn(
        "sticky z-10 flex flex-col gap-2 rounded-xl border bg-background p-3 text-sm shadow-md",
        // On a phone it sits above the bottom nav and leaves the back-to-top button's column free,
        // as the unsaved-changes bar does, so the two never overlap (LE audit 2, P4).
        isMobile
          ? "bottom-[calc(var(--mobile-nav-height)+1rem)] mr-14"
          : "bottom-2"
      )}
      data-mobile={isMobile ? "true" : undefined}
      data-testid="what-if-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">
          {summary
            ? t("whatIf.battles", {
                count: summary.battles,
                tokens: t("whatIf.tokens", { count: summary.tokens }),
              })
            : t("whatIf.title")}
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            {t("whatIf.notSaved")}
          </span>
        </p>
        <Button
          data-testid="what-if-reset"
          disabled={!summary}
          onClick={whatIf.onReset}
          size="sm"
          type="button"
          variant="outline"
        >
          {t("whatIf.reset")}
        </Button>
      </div>
      {summary ? (
        <WhatIfDetails summary={summary} />
      ) : (
        <p className="text-muted-foreground" data-testid="what-if-hint">
          {t("whatIf.hint")}
        </p>
      )}
    </div>
  )
}

/**
 * The phone's What if sheet result, pinned in the footer above Reset and Done (feedback Dec 10):
 * "3 battles · 3 tokens", then the points before → with them and the change, and Details, which
 * expands the full table (each resource now and at the end of the run), the milestone and the
 * character step line in place. Before any tick it says nothing is ticked yet.
 */
export function WhatIfSheetResult({ whatIf }: { whatIf: WhatIfViewModel }) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const [open, setOpen] = useState(false)
  const detailsId = useId()
  const { summary } = whatIf
  const points = summary?.rows.find((row) => row.key === "points")
  const delta = points ? points.now.to - points.now.from : 0
  return (
    <div
      aria-live="polite"
      className="flex w-full basis-full flex-col gap-2 text-sm"
      data-testid="what-if-panel"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <p className="font-semibold" data-testid="what-if-sheet-battles">
            {summary
              ? t("whatIf.sheetBattles", {
                  count: summary.battles,
                  tokens: t("whatIf.tokens", { count: summary.tokens }),
                })
              : t("whatIf.sheetEmpty")}
          </p>
          {points ? (
            <p
              className="text-xs text-muted-foreground tabular-nums"
              data-testid="what-if-sheet-points"
            >
              {t("whatIf.sheetPoints", {
                from: number.format(points.now.from),
                to: number.format(points.now.to),
              })}
              {delta === 0 ? null : (
                <span className="ml-1 font-medium text-primary">
                  {t(delta > 0 ? "whatIf.up" : "whatIf.down", {
                    value: number.format(Math.abs(delta)),
                  })}
                </span>
              )}
            </p>
          ) : null}
        </div>
        {summary ? (
          <Button
            aria-controls={detailsId}
            aria-expanded={open}
            data-testid="what-if-sheet-details"
            onClick={() => setOpen((current) => !current)}
            size="sm"
            type="button"
            variant="ghost"
          >
            {t("whatIf.details")}
            <ChevronUp
              aria-hidden="true"
              className={cn("transition-transform", !open && "rotate-180")}
            />
          </Button>
        ) : null}
      </div>
      {summary ? (
        <div
          className="flex max-h-[40svh] flex-col gap-2 overflow-y-auto"
          hidden={!open}
          id={detailsId}
        >
          <WhatIfDetails showMilestone summary={summary} />
        </div>
      ) : null}
    </div>
  )
}
