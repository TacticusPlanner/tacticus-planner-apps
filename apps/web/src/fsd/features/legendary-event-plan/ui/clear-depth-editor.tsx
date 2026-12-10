import { Fragment } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import type { ClearEstimate } from "@/entities/legendary-event"
import { numberFormat } from "@/shared/lib"
import {
  DetailsSheet,
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/shared/ui"

import { clearDepthBreakdown } from "../model/clear-depth-breakdown"
import type { ClearDepthBreakdownRow } from "../model/clear-depth-breakdown"
import { clearDepthDisplay } from "../model/clear-depth-display"
import { ClearDepthStepper } from "./clear-depth-stepper"

/**
 * A team's clear depth editor, opened from its range pill (feedback Dec 10): the stepper, whether
 * the depth is estimated or set by the player, and the breakdown (battles already cleared, safe,
 * likely, at best, how far short the next one is). Edits apply as they are made, so it ends with
 * Done; Use estimate clears a manual depth. On a phone it is a half-height sheet over the page or
 * the team editor (an agreed exception to the full-screen task sheet: a few lines of content), on
 * desktop a narrow dialog.
 */
export function ClearDepthEditor({
  open,
  onOpenChange,
  title,
  value,
  estimate,
  cleared,
  lockedMemberCount,
  battleCount,
  onChange,
  "data-testid": testId = "clear-depth-editor",
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** The current run's manual depth, or null. */
  value: number | null
  estimate: ClearEstimate | null
  /** Battles 1..cleared already cleared for every objective the team covers. */
  cleared: number
  /** Members the roster does not hold (not counted in the estimate). */
  lockedMemberCount: number
  battleCount: number
  onChange: (depth: number | null) => void
  "data-testid"?: string
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const isMobile = useIsMobile()
  const number = numberFormat(i18n.language)
  const display = clearDepthDisplay(value, estimate)
  const rows = clearDepthBreakdown(cleared, estimate, battleCount)
  const range = (from: number, to: number) =>
    from === to ? String(from) : `${from}–${to}`
  const rowLabel = (row: ClearDepthBreakdownRow) =>
    row.key === "likely" && row.marginPct !== null
      ? t("teams.depthEditor.likelyMargin", {
          percent: number.format(row.marginPct),
          battle: row.to,
        })
      : row.key === "short"
        ? t("teams.depthEditor.battle", { battle: row.battle })
        : t(`teams.depthEditor.${row.key}`)
  const rowValue = (row: ClearDepthBreakdownRow) =>
    row.key === "short"
      ? t("teams.depthEditor.shortValue", { percent: number.format(row.pct) })
      : range(row.from, row.to)
  const source =
    display.kind === "estimate"
      ? t("teams.depthEditor.estimated")
      : value === null
        ? null
        : t("teams.depthEditor.setByYou")
  const useEstimate =
    display.kind === "manual" && estimate ? (
      <Button
        className="md:mr-auto"
        data-testid={`${testId}-use-estimate`}
        onClick={() => onChange(null)}
        type="button"
        variant="ghost"
      >
        {t("teams.depthEditor.useEstimate", { depth: estimate.depth })}
      </Button>
    ) : null

  const body = (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-center gap-1">
        <ClearDepthStepper
          battleCount={battleCount}
          clearable={!estimate}
          data-testid={`${testId}-stepper`}
          onChange={onChange}
          touch={isMobile}
          value={display.stepperValue}
        />
        {source ? (
          <span
            className="text-xs text-muted-foreground"
            data-testid={`${testId}-source`}
          >
            {source}
          </span>
        ) : null}
        {display.kind === "estimate" && !display.estimate.calibrated ? (
          <span className="text-center text-xs text-muted-foreground">
            {t("estimates.uncalibrated")}
          </span>
        ) : null}
      </div>
      {rows.length > 0 ? (
        <dl
          className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm"
          data-testid={`${testId}-breakdown`}
        >
          {rows.map((row) => (
            <Fragment key={row.key}>
              <dt className="text-muted-foreground">{rowLabel(row)}</dt>
              <dd
                className="text-right font-medium tabular-nums"
                data-row={row.key}
              >
                {rowValue(row)}
              </dd>
            </Fragment>
          ))}
        </dl>
      ) : null}
      {estimate && lockedMemberCount > 0 ? (
        <p className="text-xs text-muted-foreground">
          {t("estimates.lockedNotCounted", { count: lockedMemberCount })}
        </p>
      ) : null}
    </div>
  )

  if (isMobile)
    return (
      <DetailsSheet
        onOpenChange={onOpenChange}
        open={open}
        testId={testId}
        title={title}
      >
        <div className="flex flex-col gap-3 pb-2">
          {body}
          {useEstimate ? <div className="flex">{useEstimate}</div> : null}
          <Button
            className="w-full"
            data-testid={`${testId}-done`}
            onClick={() => onOpenChange(false)}
            type="button"
          >
            {t("teams.depthEditor.done")}
          </Button>
        </div>
      </DetailsSheet>
    )

  return (
    <ResponsiveDialog
      data-testid={testId}
      onOpenChange={onOpenChange}
      open={open}
      width="narrow"
    >
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>{title}</ResponsiveDialogTitle>
      </ResponsiveDialogHeader>
      <ResponsiveDialogBody>{body}</ResponsiveDialogBody>
      <ResponsiveDialogFooter>
        {useEstimate}
        <Button
          data-testid={`${testId}-done`}
          onClick={() => onOpenChange(false)}
          type="button"
        >
          {t("teams.depthEditor.done")}
        </Button>
      </ResponsiveDialogFooter>
    </ResponsiveDialog>
  )
}
