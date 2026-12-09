import { useState } from "react"
import { useTranslation } from "react-i18next"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"

import { EntityIcon, RankBadge } from "@/shared/ui"
import { dateTimeFormat, numberFormat, useDateLocale } from "@/shared/lib"

import type { QuestRankUp } from "../model/quest-prep"

/** Rank-ups listed before "Show all". */
const RANK_UPS_SHOWN = 5

/** A rank-up chain's farming estimate: days and the ready date, null when it cannot be estimated
 *  (blocked or no data), "pending" while the estimator loads. */
export type QuestPrepFarming = { days: number; date: string } | null | "pending"

export type QuestPrepView =
  | { status: "loading" }
  | { status: "hidden" }
  | {
      status: "ready"
      rankUps: readonly QuestRankUp[]
      /** True when every battle with an estimate already clears. */
      allClear: boolean
      /** The date the chain should be ready by (the quest's start, or its end while it runs), as
       *  YYYY-MM-DD in local time; null without a scheduled run. */
      deadline: { date: string; kind: "start" | "end" } | null
    }

/**
 * The prep list (Quest rework, item 2; Severyn: rank upgrades only): the single rank-ups that make
 * the synced roster clear battles it does not clear now, most points first, each with the farming
 * days it takes on its own (the Legendary Event wizard's estimator) against the quest's start, and
 * Add goal (a Rank goal to the listed rank) or Open goal when an active Rank goal already reaches it.
 */
export function QuestPrepList({
  view,
  nameOf,
  farmingOf,
  goalOf,
  onAddGoal,
  onOpenGoal,
  onSelectBattle,
}: {
  view: QuestPrepView
  nameOf: (unitId: string) => string
  farmingOf: (rankUp: QuestRankUp) => QuestPrepFarming
  /** The active Rank goal that already reaches the rank-up, or null. */
  goalOf: (rankUp: QuestRankUp) => string | null
  onAddGoal: (rankUp: QuestRankUp) => void
  onOpenGoal: (goalId: string) => void
  onSelectBattle: (battle: number) => void
}) {
  const { t, i18n } = useTranslation("quest")
  const [all, setAll] = useState(false)
  if (view.status === "hidden") return null
  const number = numberFormat(i18n.language)
  const shown =
    view.status === "ready"
      ? all
        ? view.rankUps
        : view.rankUps.slice(0, RANK_UPS_SHOWN)
      : []
  return (
    <section
      aria-labelledby="quest-prep-title"
      className="flex min-w-0 flex-col gap-3 rounded-xl border p-3 sm:p-4"
      data-testid="quest-prep"
    >
      <div className="space-y-0.5">
        <h3 className="font-semibold" id="quest-prep-title">
          {t("prep.title")}
        </h3>
        <p className="text-xs text-muted-foreground">{t("prep.intro")}</p>
      </div>
      {view.status === "loading" ? <Skeleton className="h-16 w-full" /> : null}
      {view.status === "ready" && view.rankUps.length === 0 ? (
        <p
          className="text-sm text-muted-foreground"
          data-testid="quest-prep-empty"
        >
          {view.allClear ? t("prep.allClear") : t("prep.empty")}
        </p>
      ) : null}
      {shown.length > 0 && view.status === "ready" ? (
        <ul className="flex flex-col divide-y" data-testid="quest-prep-list">
          {shown.map((rankUp) => (
            <PrepRow
              deadline={view.deadline}
              farming={farmingOf(rankUp)}
              goalId={goalOf(rankUp)}
              key={rankUp.unitId}
              name={nameOf(rankUp.unitId)}
              onAddGoal={() => onAddGoal(rankUp)}
              onOpenGoal={onOpenGoal}
              onSelectBattle={onSelectBattle}
              rankUp={rankUp}
            />
          ))}
        </ul>
      ) : null}
      {view.status === "ready" && view.rankUps.length > RANK_UPS_SHOWN ? (
        <Button
          className="self-start"
          onClick={() => setAll(!all)}
          size="sm"
          variant="ghost"
        >
          {all
            ? t("prep.showFewer")
            : t("prep.showAll", {
                count: view.rankUps.length,
                formatted: number.format(view.rankUps.length),
              })}
        </Button>
      ) : null}
    </section>
  )
}

function PrepRow({
  rankUp,
  name,
  farming,
  deadline,
  goalId,
  onAddGoal,
  onOpenGoal,
  onSelectBattle,
}: {
  rankUp: QuestRankUp
  name: string
  farming: QuestPrepFarming
  deadline: { date: string; kind: "start" | "end" } | null
  goalId: string | null
  onAddGoal: () => void
  onOpenGoal: (goalId: string) => void
  onSelectBattle: (battle: number) => void
}) {
  const { t, i18n } = useTranslation("quest")
  const dateLocale = useDateLocale()
  const number = numberFormat(i18n.language)
  const late =
    farming !== null &&
    farming !== "pending" &&
    deadline !== null &&
    farming.date > deadline.date
  const farmingText = (
    value: QuestPrepFarming,
    missed: { kind: "start" | "end" } | null
  ) => {
    if (value === "pending") return t("prep.farmingPending")
    if (value === null) return t("prep.farmingUnknown")
    if (value.days === 0) return t("prep.readyNow")
    const date = dateTimeFormat(dateLocale, { dateStyle: "medium" }).format(
      new Date(`${value.date}T12:00:00`)
    )
    const parts = [
      t("prep.days", { count: value.days }),
      t("prep.readyBy", { date }),
    ]
    if (missed)
      parts.push(
        missed.kind === "end" ? t("prep.lateEnd") : t("prep.lateStart")
      )
    return parts.join(" · ")
  }
  return (
    <li
      className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2 first:pt-0 last:pb-0"
      data-testid="quest-prep-row"
      data-unit={rankUp.unitId}
    >
      <EntityIcon
        size="portrait-xs"
        alt=""
        className="shrink-0 rounded-full"
        src={characterIcon(rankUp.unitId as UnitId)}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="flex flex-wrap items-center gap-x-1.5 text-sm">
          <span className="font-medium">{name}</span>
          <RankBadge
            rank={rankUp.from.rank}
            showLabel={false}
            size="icon-sm"
            tooltip
          />
          <span aria-hidden>→</span>
          <RankBadge rank={rankUp.rank} size="icon-sm" />
        </p>
        <p className="flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground tabular-nums">
          <span className="font-medium text-foreground">
            {t("prep.points", { points: number.format(rankUp.points) })}
          </span>
          <span>·</span>
          <span>{t("prep.battles", { count: rankUp.battles.length })}</span>
          {rankUp.battles.map((battle) => (
            <Button
              className="h-auto px-0.5 text-xs text-muted-foreground underline"
              key={battle}
              onClick={() => onSelectBattle(battle)}
              size="xs"
              variant="link"
            >
              {t("prep.battle", { number: battle })}
            </Button>
          ))}
        </p>
        <p
          className={cn(
            "text-xs",
            late ? "text-warning-foreground" : "text-muted-foreground"
          )}
          data-late={late ? "true" : undefined}
          data-testid="quest-prep-farming"
        >
          {farmingText(farming, late ? deadline : null)}
        </p>
      </div>
      {goalId ? (
        <Button onClick={() => onOpenGoal(goalId)} size="sm" variant="outline">
          {t("prep.openGoal")}
        </Button>
      ) : (
        <Button onClick={onAddGoal} size="sm" variant="outline">
          {t("prep.addGoal")}
        </Button>
      )}
    </li>
  )
}
