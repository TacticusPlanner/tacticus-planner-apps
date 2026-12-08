import type { KeyboardEvent, Ref } from "react"
import { useTranslation } from "react-i18next"
import { Badge } from "@workspace/ui/components/badge"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import type {
  StepTarget,
  StepVerdict,
} from "../../model/plan-wizard/plan-ceiling"
import { targetBar } from "../../model/plan-wizard/target-step.model"
import { numberFormat } from "@/shared/lib"

const VERDICT_CLASS: Record<StepVerdict["kind"], string> = {
  reachableNow: "border-transparent bg-success text-success-foreground",
  needsUpgrades: "border-transparent bg-info-bg",
  // Warning, not the destructive red: an out-of-reach target is advice, not an error (ui-style-guide
  // rule 12; LE audit 3, W6).
  tooAmbitious: "border-transparent bg-warning text-warning-foreground",
}

/**
 * One offered step (spec: target step leads with the choice): a radio card with the step, its
 * points target, the verdict and a bar of the synced ceiling (solid) and the ceiling with every
 * recommended upgrade (hatched) against the target, capped at 100%. While the verdict is
 * rechecked it shows its last value dimmed with Checking.
 */
export function TargetCard({
  target,
  verdict,
  currentKind,
  checked,
  focusable,
  rechecking,
  syncedCeiling,
  upgradedCeiling,
  currentPoints,
  onSelect,
  onKeyDown,
  buttonRef,
}: {
  target: StepTarget
  /** The verdict shown (the last settled one while rechecking). */
  verdict: StepVerdict
  /** The live verdict, for tests and analytics. */
  currentKind: StepVerdict["kind"]
  checked: boolean
  /** The group's one tab stop. */
  focusable: boolean
  rechecking: boolean
  syncedCeiling: number
  upgradedCeiling: number
  /** The synced points now, marked on the bar (LE audit 4, N7). */
  currentPoints?: number
  onSelect: () => void
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void
  buttonRef: Ref<HTMLButtonElement>
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const bar = targetBar(target, syncedCeiling, upgradedCeiling, currentPoints)
  // One number line under the badge (audit W6): "1,782 short · 1,356 with upgrades".
  const details: string[] = []
  // The amounts count from the plan's points without upgrades on the teams it stores, the figure the
  // event page shows after Create (LE audit 4, N1).
  if (target.kind === "points") {
    if (syncedCeiling >= target.points) {
      details.push(
        t("planWizard.target.card.spare", {
          points: number.format(syncedCeiling - target.points),
        })
      )
    } else {
      details.push(
        t("planWizard.target.card.short", {
          points: number.format(target.points - syncedCeiling),
        })
      )
      if (upgradedCeiling > syncedCeiling) {
        details.push(
          upgradedCeiling >= target.points
            ? t("planWizard.target.card.spareWithUpgrades", {
                points: number.format(upgradedCeiling - target.points),
              })
            : t("planWizard.target.card.shortWithUpgrades", {
                points: number.format(target.points - upgradedCeiling),
              })
        )
      }
    }
  } else {
    details.push(t("planWizard.target.unreachable"))
  }
  const tooAmbitious = !rechecking && verdict.kind === "tooAmbitious"
  const verdictLabel = rechecking
    ? t("planWizard.target.verdicts.checking")
    : t(`planWizard.target.verdicts.${verdict.kind}`)

  return (
    <Pressable
      aria-checked={checked}
      className={cn(
        "flex min-h-11 w-full flex-col gap-2 rounded-xl border p-3 text-left",
        // The same selected style as the run cards (audit W8).
        checked && "border-primary bg-primary/10"
      )}
      data-step={target.step}
      data-testid="plan-wizard-target-option"
      data-verdict={currentKind}
      onClick={onSelect}
      onKeyDown={onKeyDown}
      ref={buttonRef}
      role="radio"
      tabIndex={focusable ? 0 : -1}
    >
      {/* The step on its own line, so a long name ("Two blue stars") never wraps around the
          badge and every card in the row keeps the same height (audit W9). */}
      <span className="font-medium">{t(`outlook.steps.${target.step}`)}</span>
      <span className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1">
        {target.kind === "points" ? (
          <span className="text-sm text-muted-foreground tabular-nums">
            {t("planWizard.target.points", {
              points: number.format(target.points),
            })}
          </span>
        ) : (
          <span />
        )}
        <Badge
          className={rechecking ? undefined : VERDICT_CLASS[verdict.kind]}
          data-testid="plan-wizard-verdict"
          variant="outline"
        >
          {verdictLabel}
        </Badge>
      </span>
      {bar ? (
        <span
          aria-hidden="true"
          className={cn(
            "relative h-2 w-full overflow-hidden rounded-full bg-muted",
            rechecking && "opacity-60"
          )}
          data-testid="plan-wizard-target-bar"
        >
          <span
            className={cn(
              "absolute inset-y-0 left-0 opacity-60",
              tooAmbitious
                ? "bg-[repeating-linear-gradient(45deg,var(--muted-foreground)_0_4px,transparent_4px_8px)]"
                : "bg-[repeating-linear-gradient(45deg,var(--primary)_0_4px,transparent_4px_8px)]"
            )}
            data-testid="plan-wizard-target-bar-upgraded"
            style={{ width: `${bar.upgraded}%` }}
          />
          <span
            // A target out of reach draws its bar in the neutral colour beside its warning badge,
            // so a long bar can't read as nearly done (LE audit 3, W6).
            className={cn(
              "absolute inset-y-0 left-0",
              tooAmbitious ? "bg-muted-foreground" : "bg-primary"
            )}
            data-testid="plan-wizard-target-bar-synced"
            style={{ width: `${bar.synced}%` }}
          />
          {bar.now === null ? null : (
            // Where the synced points are today (LE audit 4, N7).
            <span
              className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-foreground"
              data-testid="plan-wizard-target-bar-now"
              style={{ left: `${bar.now}%` }}
            />
          )}
        </span>
      ) : null}
      <span
        className={cn(
          "text-sm text-muted-foreground tabular-nums",
          rechecking && "opacity-60"
        )}
        data-testid="plan-wizard-verdict-detail"
      >
        {details.join(" · ")}
      </span>
    </Pressable>
  )
}
