import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import type {
  GameCatalogEventShopMission,
  GameCatalogEventShopMissionChain,
  GameCatalogEventShopRewardRange,
} from "@workspace/game-catalog"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { Badge } from "@workspace/ui/components/badge"
import { cn } from "@workspace/ui/lib/utils"

import { dateTimeFormat } from "@/shared/lib"

import { dailyMissionDays } from "../lib/daily-schedule"
import type { DailySchedule } from "../lib/daily-schedule"
import { sumRewards } from "../lib/event-mission-text"
import type { EventRewardFormat } from "../model/use-event-reward-format"
import { useTaskText } from "../model/use-task-text"
import { MissionTasks } from "./mission-task-text"
import { RewardPanel, RewardText } from "./reward-panel"

type Reward = Pick<GameCatalogEventShopRewardRange, "type" | "min" | "max">

const same = (a: readonly Reward[], b: readonly Reward[]) =>
  a.length === b.length &&
  a.every(
    (reward, index) =>
      reward.type === b[index]?.type &&
      reward.min === b[index].min &&
      reward.max === b[index].max
  )

/**
 * A chain (canvas Mi1) and what it pays. A chain that repeats one task with rising targets shows a bar
 * per mission scaled by its target; a chain whose missions differ (another task, or several tasks a
 * mission) lists every mission in words instead, since targets of different tasks don't compare.
 */
export function MissionChainCard({
  chain,
  kind,
  format,
  testIdPrefix = "event-shop",
  children,
}: {
  chain: GameCatalogEventShopMissionChain
  kind: "free" | "premium"
  format: EventRewardFormat
  testIdPrefix?: string
  /** A note under the chain (what its rewards do, what it needs). */
  children?: ReactNode
}) {
  const { t } = useTranslation("eventShops")
  const text = useTaskText()
  const missions = chain.missions
  const targets = missions.map((mission) => mission.tasks[0]?.target ?? 0)
  const highest = Math.max(1, ...targets)
  const taskNames = [
    ...new Set(
      missions.flatMap((mission) =>
        mission.tasks.map((task) => text.taskName(task))
      )
    ),
  ]
  const each = missions.every((mission) =>
    same(mission.rewards, missions[0]?.rewards ?? [])
  )
    ? missions[0]?.rewards
    : null
  const last = missions.length
  const firstTask = missions[0]?.tasks[0]
  const oneTask =
    firstTask !== undefined &&
    missions.every(
      (mission) =>
        mission.tasks.length === 1 &&
        mission.tasks[0] !== undefined &&
        text.taskName(mission.tasks[0]) === text.taskName(firstTask)
    )

  return (
    <RewardPanel
      className="bg-background"
      label={t("rewards.chainLabel", {
        kind: t(`rewards.${kind}`),
        count: last,
      })}
      testId={`${testIdPrefix}-chain-${chain.id}`}
    >
      {/* The chain's total, and when every mission pays the same, that pay, said once before the
          missions. Each row is named, as the two would otherwise read alike; the rewards are
          icons with their names in hints. */}
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1 text-xs">
        <dt className="text-muted-foreground">{t("rewards.chainTotal")}</dt>
        <dd data-testid={`${testIdPrefix}-chain-total`}>
          <RewardText format={format} rewards={sumRewards(missions)} />
        </dd>
        {each ? (
          <>
            <dt className="text-muted-foreground">{t("rewards.chainEach")}</dt>
            <dd data-testid={`${testIdPrefix}-chain-each`}>
              <RewardText format={format} rewards={each} />
            </dd>
          </>
        ) : null}
      </dl>
      {oneTask ? (
        <>
          <p className="text-sm font-semibold">{taskNames.join(" · ")}</p>
          <div aria-hidden="true" className="flex h-12 items-end gap-0.5">
            {missions.map((mission, index) => {
              const target = mission.tasks[0]?.target ?? 0
              return (
                <Tooltip key={mission.id}>
                  <TooltipTrigger asChild>
                    <span
                      className={cn(
                        "min-h-1.5 flex-1 rounded-t-sm",
                        kind === "premium" ? "bg-gold" : "bg-primary"
                      )}
                      style={{
                        height: `${Math.round((target / highest) * 100)}%`,
                      }}
                    />
                  </TooltipTrigger>
                  <TooltipContent>{`${index + 1}: ${format.number(target)}`}</TooltipContent>
                </Tooltip>
              )
            })}
          </div>
          <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
            <span>
              {t("rewards.step", {
                position: 1,
                target: format.number(targets[0] ?? 0),
              })}
            </span>
            <span>
              {t("rewards.step", {
                position: last,
                target: format.number(targets[last - 1] ?? 0),
              })}
            </span>
          </div>
        </>
      ) : (
        <ol
          className="flex flex-col divide-y text-sm"
          data-testid={`${testIdPrefix}-chain-steps`}
        >
          {missions.map((mission, index) => (
            <li className="flex gap-2 py-1.5" key={mission.id}>
              <span className="w-6 shrink-0 text-right text-muted-foreground tabular-nums">
                {index + 1}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <MissionTasks tasks={mission.tasks} />
                {each ? null : (
                  <RewardText format={format} rewards={mission.rewards} />
                )}
              </span>
            </li>
          ))}
        </ol>
      )}
      {children}
      {/* Every mission in words for assistive tech; the bars show the same. */}
      {oneTask ? (
        <ol className="sr-only">
          {missions.map((mission, index) => (
            <li key={mission.id}>
              {t("rewards.position", { position: index + 1, length: last })}:{" "}
              {mission.tasks.map((task) => text.task(task)).join(", ")}
            </li>
          ))}
        </ol>
      ) : null}
    </RewardPanel>
  )
}

/** The daily missions as tiles (a list on a phone): one a day, each with its event day and date when
 *  the event is dated, today's marked and past ones dimmed; their total in the heading. */
export function DailyMissions({
  missions,
  format,
  phone,
  empty,
  schedule,
  testIdPrefix = "event-shop",
}: {
  missions: readonly GameCatalogEventShopMission[]
  format: EventRewardFormat
  phone: boolean
  /** Shown when there is no daily mission. */
  empty: string
  /** When the missions run; omitted for an undated event, whose missions show no day. */
  schedule?: DailySchedule
  testIdPrefix?: string
}) {
  const { t, i18n } = useTranslation("eventShops")
  const days = schedule ? dailyMissionDays(missions.length, schedule) : null
  const dateFormat = dateTimeFormat(i18n.language, {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  })
  return (
    <RewardPanel
      label={t("rewards.dailyLabel")}
      note={
        missions.length > 0 ? (
          <RewardText
            format={format}
            rewards={sumRewards(missions)}
            suffix={t("rewards.inTotal")}
          />
        ) : undefined
      }
      testId={`${testIdPrefix}-daily-missions`}
    >
      {missions.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul
          className={cn(
            phone
              ? "flex flex-col divide-y"
              : "grid grid-cols-2 gap-1.5 lg:grid-cols-3"
          )}
        >
          {missions.map((mission, index) => {
            const day = days?.[index]
            return (
              <li
                key={mission.id}
                aria-current={day?.state === "today" ? "date" : undefined}
                className={cn(
                  "flex min-w-0 flex-col gap-1",
                  phone ? "py-2" : "rounded-md border p-2",
                  day?.state === "today" && !phone && "border-primary",
                  day?.state === "past" && "opacity-60"
                )}
                data-state={day?.state}
                data-testid={`${testIdPrefix}-mission-${mission.id}`}
              >
                {day ? (
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    {t("rewards.missionDay", {
                      day: day.day,
                      date: dateFormat.format(day.dateMs),
                    })}
                    {day.state === "today" ? (
                      <Badge variant="default">
                        {t("rewards.missionToday")}
                      </Badge>
                    ) : null}
                  </span>
                ) : null}
                <div
                  className={cn(
                    "flex min-w-0 gap-1",
                    phone ? "items-center justify-between" : "flex-col"
                  )}
                >
                  <MissionTasks tasks={mission.tasks} />
                  <RewardText format={format} rewards={mission.rewards} />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </RewardPanel>
  )
}
