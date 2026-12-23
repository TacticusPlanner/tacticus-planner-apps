import type { KeyboardEvent, Ref } from "react"
import { useTranslation } from "react-i18next"
import { Badge } from "@workspace/ui/components/badge"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import { progressionVisual, rarityIcon } from "@workspace/game-catalog"
import { progressionRarity } from "@workspace/game-domain"

import { ASCENSION_STEP_PROGRESSION } from "@/entities/legendary-event"
import type { AscensionStep } from "@/entities/legendary-event"
import type {
  StepTarget,
  StepVerdict,
} from "../../model/plan-wizard/plan-ceiling"
import { isTight, targetBar } from "../../model/plan-wizard/target-step.model"
import type { TargetPrice } from "../../model/plan-wizard/target-step.model"
import { numberFormat } from "@/shared/lib"
import { EntityIcon } from "@/shared/ui"

const VERDICT_CLASS: Record<StepVerdict["kind"], string> = {
  reachableNow: "border-transparent bg-success text-success-foreground",
  needsUpgrades: "border-transparent bg-info-bg",
  close: "border-transparent bg-warning text-warning-foreground",
  // Neutral, not the destructive red: an out-of-reach target is advice, not an error (ui-style-guide
  // rule 12; LE audit 3, W6). The warning colour marks what the player can still act on.
  tooAmbitious: "border-transparent bg-muted text-muted-foreground",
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
  price,
  lostBattle,
  closersBelow = false,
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
  /** The upgrades it takes, or for a target out of reach the ones that fall short of it; `searching`
   *  until that is known, null when it can't be estimated. */
  price: TargetPrice | "searching" | null
  /** The most points one lost battle can cost, today or with the upgrades the step needs. */
  lostBattle: number
  /** Ways to finish this Close target are listed under the cards. */
  closersBelow?: boolean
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
  const tight =
    target.kind === "points" &&
    !rechecking &&
    isTight(
      (verdict.kind === "reachableNow" ? syncedCeiling : upgradedCeiling) -
        target.points,
      lostBattle
    )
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
      <span className="flex w-full flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="flex items-center gap-2 font-medium">
          <StepIcon step={target.step} />
          {t(`outlook.steps.${target.step}`)}
        </span>
        {target.kind === "points" ? (
          <span className="text-sm text-muted-foreground tabular-nums">
            {t("planWizard.target.points", {
              points: number.format(target.points),
            })}
          </span>
        ) : null}
      </span>
      <span className="flex w-full flex-wrap items-center gap-x-2 gap-y-1">
        <Badge
          className={rechecking ? undefined : VERDICT_CLASS[verdict.kind]}
          data-testid="plan-wizard-verdict"
          variant="outline"
        >
          {verdictLabel}
        </Badge>
        {tight ? (
          <Badge
            className="border-transparent bg-warning text-warning-foreground"
            data-testid="plan-wizard-tight"
            variant="outline"
          >
            {t("planWizard.target.tight")}
          </Badge>
        ) : null}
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
            // A target out of reach draws its bar in the neutral colour of its badge,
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
      {price !== null && target.kind === "points" ? (
        <PriceLine price={price} verdict={verdict.kind} />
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
      {closersBelow ? (
        <span className="text-sm">
          {t("planWizard.target.card.closeBelow")}
        </span>
      ) : null}
      {tight ? (
        <span className="text-sm text-muted-foreground">
          {t("planWizard.target.tightNote")}
        </span>
      ) : null}
    </Pressable>
  )
}

/** What the target takes, on one line that a skeleton holds while the search runs, so the cards keep
 *  their height when it ends. */
function PriceLine({
  price,
  verdict,
}: {
  price: TargetPrice | "searching"
  verdict: StepVerdict["kind"]
}) {
  const { t } = useTranslation("legendaryEvents")
  if (price === "searching") {
    return (
      <Skeleton className="h-5 w-40" data-testid="plan-wizard-price-loading" />
    )
  }
  const text = () => {
    if (verdict === "reachableNow") {
      return t("planWizard.target.card.noUpgrades")
    }
    if (price.upgrades === 0) return t("planWizard.target.card.noneFit")
    if (verdict === "tooAmbitious") {
      return t("planWizard.target.card.notEnough", { count: price.upgrades })
    }
    return `${t("planWizard.target.card.upgrades", { count: price.upgrades })} · ${t("planWizard.target.card.days", { count: price.days })}`
  }
  return (
    <span className="text-sm tabular-nums" data-testid="plan-wizard-price">
      {text()}
    </span>
  )
}

/** The step's own mark: the rarity it unlocks or ascends to, else its star. Decorative: the step's
 *  name is beside it. */
function StepIcon({ step }: { step: AscensionStep }) {
  const progression = ASCENSION_STEP_PROGRESSION[step]
  const visual = progressionVisual(progression)
  const src =
    step === "unlock" || step === "mythic" || visual.kind !== "stars"
      ? rarityIcon(progressionRarity(progression))
      : visual.icon
  return <EntityIcon alt="" size="icon" src={src} />
}
