import type { Ref } from "react"
import { useTranslation } from "react-i18next"
import { Check } from "lucide-react"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { cn } from "@workspace/ui/lib/utils"

import { EventUnitTile, useObjectiveLabel } from "@/entities/legendary-event"
import type {
  BattleProgressView,
  LegendaryEvent,
} from "@/entities/legendary-event"
import { numberFormat } from "@/shared/lib"
import { EntityIcon, ObjectiveIcon, portraitClassName } from "@/shared/ui"

import { useProgressColumns } from "../../../model/legendary-event/progress/progress-columns"
import type { ProgressColumn } from "../../../model/legendary-event/progress/progress-columns"
import type {
  ShareImageViewModel,
  ShareLaneProgressViewModel,
  ShareLaneViewModel,
  ShareTeamViewModel,
} from "../../../model/legendary-event/share/share-image.view-model"
import { ProgressColumnIcon } from "../progress/progress-parts"

export interface ShareImageParts {
  progress: boolean
  teams: boolean
}

/**
 * The image a player shares (spec: legendary-event-share-image): the event's name and points,
 * then each lane with its points, every battle in battle order (cleared battles stay in place,
 * tinted and ticked) and its teams with each unit's rank, rarity, stars and ability levels. It is
 * read-only and drawn in the page's theme. The lanes sit side by side when the dialog is wide.
 */
export function ShareImageCard({
  event,
  name,
  share,
  parts,
  ref,
}: {
  event: LegendaryEvent
  name: string
  share: ShareImageViewModel
  parts: ShareImageParts
  ref?: Ref<HTMLDivElement>
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  return (
    <div
      className="flex w-full min-w-0 flex-col gap-4 rounded-xl border bg-card p-4 text-card-foreground"
      data-testid="share-image-card"
      ref={ref}
    >
      <header className="flex items-center gap-3">
        <span
          className={cn(
            "block shrink-0 overflow-hidden rounded-full bg-portrait",
            portraitClassName("portrait-sm")
          )}
        >
          <EntityIcon
            alt=""
            className="size-full object-cover"
            src={characterIcon(event.id as UnitId)}
          />
        </span>
        <div className="flex min-w-0 flex-col">
          <h3 className="truncate text-lg font-semibold">{name}</h3>
          {parts.progress && share.pointsEarned !== null ? (
            <p
              className="text-sm text-muted-foreground tabular-nums"
              data-testid="share-image-points"
            >
              {t("share.points", { points: number.format(share.pointsEarned) })}
            </p>
          ) : null}
        </div>
      </header>
      <div className="grid min-w-0 grid-cols-1 gap-3 @4xl:grid-cols-3">
        {share.lanes.map((lane) => (
          <ShareLane
            event={event}
            key={lane.laneId}
            lane={lane}
            parts={parts}
          />
        ))}
      </div>
      <p className="text-right text-xs text-muted-foreground">
        {t("share.footer")}
      </p>
    </div>
  )
}

function ShareLane({
  event,
  lane,
  parts,
}: {
  event: LegendaryEvent
  lane: ShareLaneViewModel
  parts: ShareImageParts
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const columns = useProgressColumns(event[lane.laneId])
  return (
    <section
      className="flex min-w-0 flex-col gap-3 rounded-lg border p-3"
      data-lane={lane.laneId}
      data-testid="share-image-lane"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h4 className="font-semibold">{t(`lanes.${lane.laneId}`)}</h4>
        {parts.progress && lane.progress ? (
          <span className="text-sm font-medium tabular-nums">
            {t("progress.laneTotal", {
              earned: number.format(lane.progress.pointsEarned),
              max: number.format(lane.progress.maxPoints),
            })}
          </span>
        ) : null}
      </div>
      {parts.progress ? (
        lane.progress ? (
          <ShareProgressTable columns={columns} progress={lane.progress} />
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("share.noProgress")}
          </p>
        )
      ) : null}
      {parts.teams ? (
        lane.teams.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {lane.teams.map((team) => (
              <ShareTeam event={event} key={team.id} lane={lane} team={team} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t("share.noTeams")}</p>
        )
      ) : null}
    </section>
  )
}

/** Every battle in battle order: number, one cell per column (defeat-all, then the objectives) and
 *  its points earned of the maximum. A fully cleared battle is tinted and ticked. */
function ShareProgressTable({
  columns,
  progress,
}: {
  columns: readonly ProgressColumn[]
  progress: ShareLaneProgressViewModel
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  return (
    <table className="w-full text-xs" data-testid="share-image-progress">
      <thead>
        <tr className="border-b">
          <th className="py-1 pr-1 text-left font-medium" scope="col">
            <span className="sr-only">{t("progress.battle")}</span>
            <span aria-hidden="true">#</span>
          </th>
          {columns.map((column, index) => (
            <th className="px-0.5 py-1 font-normal" key={index} scope="col">
              <span className="flex flex-col items-center gap-0.5">
                <ProgressColumnIcon column={column} />
                <span className="text-muted-foreground tabular-nums">
                  {column.points}
                </span>
              </span>
              <span className="sr-only">{column.label}</span>
            </th>
          ))}
          <th className="py-1 pl-1 text-right font-medium" scope="col">
            {t("progress.points")}
          </th>
        </tr>
      </thead>
      <tbody>
        {progress.battles.map((battle) => (
          <ShareBattleRow battle={battle} key={battle.index} number={number} />
        ))}
      </tbody>
    </table>
  )
}

function ShareBattleRow({
  battle,
  number,
}: {
  battle: BattleProgressView
  number: Intl.NumberFormat
}) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <tr
      className={cn(
        "border-b last:border-0",
        battle.complete && "bg-(--event-legendary)/15"
      )}
      data-battle={battle.index + 1}
      data-complete={battle.complete}
      data-testid="share-image-battle"
    >
      <th
        className="py-0.5 pr-1 text-left font-medium tabular-nums"
        scope="row"
      >
        <span className="inline-flex items-center gap-0.5">
          {battle.index + 1}
          {battle.complete ? (
            <Check aria-hidden="true" className="size-icon-xs" />
          ) : null}
        </span>
        {battle.complete ? (
          <span className="sr-only">{t("share.cleared")}</span>
        ) : null}
      </th>
      {battle.cleared.map((cleared, index) => (
        <td className="p-0.5 text-center" key={index}>
          <span
            className={cn(
              "inline-flex size-4 items-center justify-center rounded-full align-middle",
              cleared
                ? "bg-(--event-legendary) text-white"
                : "border border-dashed border-muted-foreground/50"
            )}
            data-cleared={cleared}
          >
            {cleared ? (
              <Check
                aria-hidden="true"
                className="size-icon-xs"
                strokeWidth={3}
              />
            ) : null}
          </span>
        </td>
      ))}
      <td className="py-0.5 pl-1 text-right whitespace-nowrap tabular-nums">
        {t("progress.battlePoints", {
          earned: number.format(battle.pointsEarned),
          max: number.format(battle.maxPoints),
        })}
      </td>
    </tr>
  )
}

/** A team: its name, how deep it clears, the objectives it covers, then its members and reserve. */
function ShareTeam({
  event,
  lane,
  team,
}: {
  event: LegendaryEvent
  lane: ShareLaneViewModel
  team: ShareTeamViewModel
}) {
  const { t } = useTranslation("legendaryEvents")
  const objectiveLabel = useObjectiveLabel()
  const objectives = event[lane.laneId].unitsRestrictions.filter((objective) =>
    team.objectiveIndexes.includes(objective.index)
  )
  return (
    <li
      className="flex min-w-0 flex-col gap-1.5 border-t pt-2 first:border-0 first:pt-0"
      data-testid="share-image-team"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="min-w-0 truncate text-sm font-semibold">
          {team.name}
        </span>
        {team.depth !== null ? (
          <span className="text-xs text-muted-foreground tabular-nums">
            {t("teams.depthBar.battles", { depth: team.depth })}
          </span>
        ) : null}
        <span className="ml-auto flex items-center gap-0.5">
          {objectives.map((objective) => {
            const { label, icon } = objectiveLabel(objective)
            return (
              <span key={objective.index}>
                <ObjectiveIcon icon={icon} />
                <span className="sr-only">{label}</span>
              </span>
            )
          })}
        </span>
      </div>
      <ul className="flex flex-wrap items-start gap-x-0.5 gap-y-1">
        {team.members.map((member, index) => (
          <li key={`${member.unitId}-${index}`}>
            <EventUnitTile unit={member} />
          </li>
        ))}
        {team.reserve ? (
          <li className="ml-1 flex flex-col items-center border-l pl-2">
            <EventUnitTile unit={team.reserve} />
            <span className="text-xs text-muted-foreground">
              {t("teams.reserve")}
            </span>
          </li>
        ) : null}
      </ul>
    </li>
  )
}
