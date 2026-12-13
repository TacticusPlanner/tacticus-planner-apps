import { Fragment, useCallback } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import { Button } from "@workspace/ui/components/button"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import { formatBattleRuns } from "@/entities/legendary-event"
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
 * desktop a narrow dialog, or with `inline` a panel in place (the team card's, feedback Dec 10:
 * stepper beside the breakdown, Done closes it).
 */
export function ClearDepthEditor({
  open,
  onOpenChange,
  title,
  value,
  estimate,
  cleared,
  clearedAfterGap = [],
  lockedMemberCount,
  battleCount,
  onChange,
  inline = false,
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
  /** Battles past the first gap that are cleared too (REQ-300); the breakdown skips them. */
  clearedAfterGap?: readonly number[]
  /** Members the roster does not hold (not counted in the estimate). */
  lockedMemberCount: number
  battleCount: number
  onChange: (depth: number | null) => void
  /** On desktop, render in place (a panel where the caller puts it) instead of a dialog. */
  inline?: boolean
  "data-testid"?: string
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const isMobile = useIsMobile()
  const number = numberFormat(i18n.language)
  const display = clearDepthDisplay(value, estimate)
  const rows = clearDepthBreakdown(
    cleared,
    estimate,
    battleCount,
    clearedAfterGap
  )
  const rowLabel = (row: ClearDepthBreakdownRow) =>
    breakdownRowLabel(row, t, number)
  const rowValue = (row: ClearDepthBreakdownRow) =>
    breakdownRowValue(row, t, number)
  const source = depthSource(display.kind, value, t)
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

  const stepper = (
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
  )
  const breakdown =
    rows.length > 0 ? (
      <dl
        className="grid min-w-48 flex-1 grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm"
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
    ) : null
  const lockedNote =
    estimate && lockedMemberCount > 0 ? (
      <p className="text-xs text-muted-foreground">
        {t("estimates.lockedNotCounted", { count: lockedMemberCount })}
      </p>
    ) : null
  const done = (
    <Button
      data-testid={`${testId}-done`}
      onClick={() => onOpenChange(false)}
      type="button"
    >
      {t("teams.depthEditor.done")}
    </Button>
  )
  const body = (
    <div className="flex flex-col gap-4">
      {stepper}
      {breakdown}
      {lockedNote}
    </div>
  )

  if (inline && !isMobile)
    return open ? (
      <InlineDepthPanel
        breakdown={breakdown}
        done={done}
        lockedNote={lockedNote}
        stepper={stepper}
        testId={testId}
        title={title}
        useEstimate={useEstimate}
      />
    ) : null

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
          <div className="flex *:flex-1">{done}</div>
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
        {done}
      </ResponsiveDialogFooter>
    </ResponsiveDialog>
  )
}

/** The editor in place (the team card's on desktop): the stepper beside the breakdown, Use
 *  estimate and Done under them. It takes focus when it opens, so the keyboard lands in it. */
function InlineDepthPanel({
  title,
  stepper,
  breakdown,
  lockedNote,
  useEstimate,
  done,
  testId,
}: {
  title: string
  stepper: ReactNode
  breakdown: ReactNode
  lockedNote: ReactNode
  useEstimate: ReactNode
  done: ReactNode
  testId: string
}) {
  const focusPanel = useCallback((node: HTMLElement | null) => {
    node?.focus({ preventScroll: true })
  }, [])
  return (
    <section
      aria-label={title}
      className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-3 outline-none"
      data-testid={testId}
      ref={focusPanel}
      tabIndex={-1}
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {stepper}
        {breakdown}
      </div>
      {lockedNote}
      <div className="flex items-center justify-end gap-2">
        {useEstimate}
        {done}
      </div>
    </section>
  )
}

function breakdownRowLabel(
  row: ClearDepthBreakdownRow,
  t: TFunction<"legendaryEvents">,
  number: Intl.NumberFormat
): string {
  if (row.key === "likely" && row.marginPct !== null)
    return t("teams.depthEditor.likelyMargin", {
      percent: number.format(row.marginPct),
      battle: row.to,
    })
  if (row.key === "short")
    return t("teams.depthEditor.battle", { battle: row.battle })
  return t(`teams.depthEditor.${row.key}`)
}

function breakdownRowValue(
  row: ClearDepthBreakdownRow,
  t: TFunction<"legendaryEvents">,
  number: Intl.NumberFormat
): string {
  if (row.key === "short")
    return t("teams.depthEditor.shortValue", {
      percent: number.format(row.pct),
    })
  if (row.runs) return formatBattleRuns(row.runs)
  return row.from === row.to ? String(row.from) : `${row.from}–${row.to}`
}

/** Where the stepper's depth comes from: "Estimated", "Set by you", or nothing without one. */
function depthSource(
  kind: ReturnType<typeof clearDepthDisplay>["kind"],
  value: number | null,
  t: TFunction<"legendaryEvents">
): string | null {
  if (kind === "estimate") return t("teams.depthEditor.estimated")
  return value === null ? null : t("teams.depthEditor.setByYou")
}
