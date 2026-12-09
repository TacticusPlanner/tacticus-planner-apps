import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { cn } from "@workspace/ui/lib/utils"

import { numberFormat } from "@/shared/lib"

import type { WhatIfViewModel } from "../../../model/legendary-event/what-if.view-model"
import { GoalLine } from "../current-run-status"

/**
 * The what-if panel (spec: what-if on the run tab), pinned to the bottom of the screen while the
 * progress grid is in view: the ticked battles, each resource now and at the end of the run before
 * → with them (phones: the new value and the change), the next milestone (not on phones) and the
 * character step line with them, and Reset. Nothing here is saved.
 */
export function WhatIfPanel({
  whatIf,
  placement = "page",
}: {
  whatIf: WhatIfViewModel
  /** `dialog`: the phone's full-screen What if, under the grid: no card, nothing sticky. */
  placement?: "page" | "dialog"
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const isMobile = useIsMobile()
  const number = numberFormat(i18n.language)
  const { summary } = whatIf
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
  const endLabel = summary?.endRun
    ? summary.endRun.unknown
      ? t("runStatus.current.endNext")
      : t("runStatus.current.end", { run: summary.endRun.run })
    : null
  return (
    <div
      aria-live="polite"
      className={cn(
        "flex flex-col gap-2 text-sm",
        placement === "page" &&
          "sticky z-10 rounded-xl border bg-background p-3 shadow-md",
        // On a phone it sits above the bottom nav and leaves the back-to-top button's column free,
        // as the unsaved-changes bar does, so the two never overlap (LE audit 2, P4).
        placement === "page" &&
          (isMobile
            ? "bottom-[calc(var(--mobile-nav-height)+1rem)] mr-14"
            : "bottom-2")
      )}
      data-mobile={isMobile ? "true" : undefined}
      data-testid="what-if-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">
          {summary
            ? t("whatIf.battles", { count: summary.battles })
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
        <>
          <table className="w-full" data-testid="what-if-table">
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th className="pb-1 text-left font-normal">
                  <span className="sr-only">
                    {t("runStatus.current.resource")}
                  </span>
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
            <li className="max-sm:hidden" data-testid="what-if-milestone">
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
          </ul>
        </>
      ) : (
        <p className="text-muted-foreground" data-testid="what-if-hint">
          {t("whatIf.hint")}
        </p>
      )}
    </div>
  )
}
