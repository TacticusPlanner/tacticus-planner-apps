import { useTranslation } from "react-i18next"
import { ArrowLeftRight } from "lucide-react"
import { cn } from "@workspace/ui/lib/utils"

import type { LineupSwap } from "../lib/lineup-swaps"
import { useUnitName } from "@/shared/unit-name"

/**
 * The members a Missions order token swaps (spec: Missions order swaps): "Yazaghor → Tyrant Guard",
 * one pair per swap. On the Next token card with a heading and the reason; in a row as one short
 * muted line.
 */
export function LineupSwapsLine({
  swaps,
  compact = false,
  testId,
}: {
  swaps: readonly LineupSwap[] | undefined
  compact?: boolean
  testId: string
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const unitName = useUnitName()
  if (!swaps || swaps.length === 0) return null
  const pairs = new Intl.ListFormat(i18n.language, {
    type: "unit",
    style: "short",
  }).format(
    swaps.map((swap) =>
      t("tokenPlan.swaps.pair", {
        out: unitName("Character", swap.out),
        in: unitName("Character", swap.in),
      })
    )
  )
  return (
    <p
      className={cn(
        "flex min-w-0 items-start gap-1.5",
        compact ? "text-xs text-muted-foreground" : "text-sm"
      )}
      data-testid={testId}
    >
      <ArrowLeftRight
        aria-hidden="true"
        className={cn(
          "mt-0.5 shrink-0",
          compact ? "size-icon-sm" : "size-icon text-primary"
        )}
      />
      <span className="min-w-0">
        {compact ? (
          t("tokenPlan.swaps.short", { pairs })
        ) : (
          <>
            <span className="font-medium">{t("tokenPlan.swaps.title")}</span>{" "}
            {pairs}
            <span className="block text-muted-foreground">
              {t("tokenPlan.swaps.note")}
            </span>
          </>
        )}
      </span>
    </p>
  )
}
