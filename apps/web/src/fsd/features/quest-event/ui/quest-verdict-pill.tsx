import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"

import type { QuestVerdict } from "../model/quest-estimates"

const VERDICT_STYLES: Record<QuestVerdict | "easy", string> = {
  easy: "bg-success text-success-foreground",
  clears: "bg-success text-success-foreground",
  close: "bg-warning text-warning-foreground",
  fails: "bg-destructive/15 text-destructive",
  unknown: "bg-muted text-muted-foreground",
  pending: "text-muted-foreground",
}

/** A battle's clear verdict as a coloured pill ("Clears easily", "Close", "Doesn't clear"). */
export function QuestVerdictPill({
  verdict,
  testId,
}: {
  verdict: QuestVerdict | "easy" | undefined
  testId: string
}) {
  const { t } = useTranslation("quest")
  if (!verdict) return null
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-1.5 text-xs font-medium",
        VERDICT_STYLES[verdict]
      )}
      data-testid={testId}
      data-verdict={verdict}
    >
      {verdict === "pending" ? (
        <>
          <span aria-hidden>–</span>
          <span className="sr-only">{t("estimate.verdict.pending")}</span>
        </>
      ) : (
        t(`estimate.verdict.${verdict}`)
      )}
    </span>
  )
}
