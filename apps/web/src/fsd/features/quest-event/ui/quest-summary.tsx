import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { questEventPointsIcon } from "@workspace/game-catalog"
import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Progress } from "@workspace/ui/components/progress"
import { Pressable } from "@workspace/ui/components/pressable"
import { cn } from "@workspace/ui/lib/utils"

import { EntityIcon } from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

import type { QuestScore } from "../model/quest-score"
import type { QuestTokenPlan } from "../model/quest-token-plan"

/** The battles with the most points left that the card names; the battle list shows the rest. */
const POINTS_LEFT_SHOWN = 3

/**
 * The points total against the quest's maximum, the crates it opens and the points to the next one,
 * with what that crate holds (audit R2), and the three battles with the most points left, each
 * selecting its battle (the rest are counted). `crateCount` null (crates loading or failed) shows a
 * dash for the crate line only. `compact` (phones, audit L1) drops the visible title and the
 * points-left chips (the tier headings say what is left to improve) and adds the attempts line, so
 * the battle list starts high on the page.
 */
export function QuestSummary({
  score,
  crateCount,
  onSelect,
  saveFailed,
  projected = null,
  nextCrateRewards = null,
  showPointsLeft = true,
  compact = false,
  tokenPlan = null,
}: {
  score: QuestScore
  crateCount: number | null
  onSelect: (battle: number) => void
  saveFailed: boolean
  /** The projection from entered scores and clear estimates, or null without one. */
  projected?: QuestScore | null
  /** The next crate's rewards (icons with amounts), or null. */
  nextCrateRewards?: ReactNode
  /** False in a preview, where no battle has points left to chase yet (audit S4). */
  showPointsLeft?: boolean
  compact?: boolean
  /** The attempts plan, shown as one line in the compact card. */
  tokenPlan?: QuestTokenPlan | null
}) {
  const { t, i18n } = useTranslation("quest")
  const number = numberFormat(i18n.language)
  return (
    <section
      aria-labelledby="quest-summary-title"
      className={cn(
        "flex min-w-0 flex-col rounded-xl border",
        compact ? "gap-2 p-3" : "gap-3 p-4"
      )}
      data-testid="quest-summary"
    >
      <h3
        className={compact ? "sr-only" : "font-semibold"}
        id="quest-summary-title"
      >
        {t("summary.title")}
      </h3>
      <p
        className="flex items-center gap-2 text-2xl font-semibold tabular-nums"
        data-testid="quest-summary-total"
      >
        <EntityIcon
          size="icon-lg"
          alt=""
          className="shrink-0"
          src={questEventPointsIcon()}
        />
        {t("summary.total", {
          total: number.format(score.total),
          max: number.format(score.max),
        })}
      </p>
      <Progress
        aria-label={t("summary.title")}
        value={score.max > 0 ? (score.total / score.max) * 100 : 0}
      />
      {projected ? (
        <p
          className="text-sm text-muted-foreground tabular-nums"
          data-testid="quest-summary-projected"
        >
          {t("estimate.projected", {
            total: number.format(projected.total),
            max: number.format(projected.max),
            opened: number.format(projected.cratesOpened),
            count: number.format(crateCount ?? 0),
          })}
        </p>
      ) : null}
      <p className="text-sm" data-testid="quest-summary-crates">
        {crateCount === null ? (
          t("summary.cratesUnknown")
        ) : (
          <>
            {t("summary.crates", {
              opened: number.format(score.cratesOpened),
              count: number.format(crateCount),
            })}
            {score.nextCrate ? (
              <span className="text-muted-foreground">
                {" · "}
                {t("summary.nextCrate", {
                  points: number.format(score.nextCrate.pointsLeft),
                  number: score.nextCrate.number,
                })}
              </span>
            ) : null}
          </>
        )}
      </p>
      {nextCrateRewards !== null && score.nextCrate ? (
        <div data-testid="quest-summary-next-crate">{nextCrateRewards}</div>
      ) : null}
      {compact && tokenPlan?.kind === "running" ? (
        <AttemptsLine plan={tokenPlan} />
      ) : null}
      {showPointsLeft && !compact && score.pointsLeft.length > 0 ? (
        <PointsLeft onSelect={onSelect} pointsLeft={score.pointsLeft} />
      ) : null}
      {saveFailed ? (
        <Alert data-testid="quest-save-failed" variant="destructive">
          <AlertDescription>{t("summary.saveFailed")}</AlertDescription>
        </Alert>
      ) : null}
    </section>
  )
}

/** The attempts left against the battles to improve, in one line. */
function AttemptsLine({
  plan,
}: {
  plan: Extract<QuestTokenPlan, { kind: "running" }>
}) {
  const { t, i18n } = useTranslation("quest")
  const number = numberFormat(i18n.language)
  return (
    <p className="text-sm" data-testid="quest-summary-attempts">
      {plan.battlesToImprove === 0
        ? t("tokens.perfect")
        : `${t("tokens.attempts", {
            attempts: number.format(plan.attempts),
            battles: number.format(plan.battlesToImprove),
          })} · ${
            plan.spare >= 0
              ? t("tokens.spare", { count: plan.spare })
              : t("tokens.short", { count: -plan.spare })
          }`}
    </p>
  )
}

/** The battles with the most points left, each selecting its battle; the rest are counted. */
function PointsLeft({
  pointsLeft,
  onSelect,
}: {
  pointsLeft: QuestScore["pointsLeft"]
  onSelect: (battle: number) => void
}) {
  const { t, i18n } = useTranslation("quest")
  const number = numberFormat(i18n.language)
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <h4 className="text-sm font-medium">{t("summary.pointsLeft")}</h4>
      <ul
        className="flex flex-wrap items-center gap-1.5"
        data-testid="quest-points-left"
      >
        {pointsLeft.slice(0, POINTS_LEFT_SHOWN).map((battle) => (
          <li key={battle.number}>
            <Pressable
              className="relative inline-flex min-h-8 items-center gap-1 rounded-full border px-2.5 text-xs pointer-coarse:min-h-10 pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-1"
              data-battle={battle.number}
              onClick={() => onSelect(battle.number)}
            >
              <span className="font-medium">
                {t("battles.battle", { number: battle.number })}
              </span>
              <span className="text-muted-foreground tabular-nums">
                {t("summary.pointsLeftRow", {
                  left: number.format(battle.left),
                })}
              </span>
            </Pressable>
          </li>
        ))}
        {pointsLeft.length > POINTS_LEFT_SHOWN ? (
          <li
            className="text-xs text-muted-foreground"
            data-testid="quest-points-left-more"
          >
            {t("summary.pointsLeftMore", {
              count: pointsLeft.length - POINTS_LEFT_SHOWN,
            })}
          </li>
        ) : null}
      </ul>
    </div>
  )
}
