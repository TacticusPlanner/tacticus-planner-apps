import { useState } from "react"
import type { ReactElement } from "react"
import { useTranslation } from "react-i18next"
import { PinIcon } from "lucide-react"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Button } from "@workspace/ui/components/button"

import { EntityIcon, HintTrigger, ProgressionSummary } from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

import type { QuestTeam } from "../model/quest-team"
import type { QuestTeamViewModel } from "../model/use-quest-plan"
import { QuestAboveCapHint } from "./quest-above-cap-hint"
import { QuestRoleIcons } from "./quest-role-icons"
import { QuestTeamOptionsDialog } from "./quest-team-options-dialog"

/** Every quest battle needs at least this many units deployed. */
const MIN_TEAM = 3

/**
 * The suggested team for a quest battle (spec: quest-event-teams): the featured hero pinned, then
 * the strongest eligible units, each with its rarity, stars and rank at the tier's cap (as enemies
 * show theirs) and its power there,
 * with notes for a short roster, an unsynced account and unavailable power, and every eligible unit
 * one press away to compare other lineups.
 */
export function QuestTeamSection({
  view,
  nameOf,
  battleNumber = null,
  onOptionsOpen,
  estimate = null,
  objectives = null,
}: {
  /** The battle's objective chips, shown in the "All options" dialog (feedback round 4). */
  objectives?: ReactElement | null
  view: QuestTeamViewModel
  nameOf: (unitId: string) => string
  battleNumber?: number | null
  /** Called as the "All options" dialog opens (analytics). */
  onOptionsOpen?: () => void
  /** The battle's clear estimate line, in place of the team power line (feedback round 3). */
  estimate?: ReactElement | null
}) {
  const { t } = useTranslation("quest")
  return (
    <section
      aria-labelledby="quest-team-title"
      className="flex min-w-0 flex-col gap-2 rounded-xl border p-3"
      data-testid="quest-team"
    >
      <h4 className="text-sm font-semibold" id="quest-team-title">
        {t("team.title")}
      </h4>
      {view.status === "loading" ? (
        <Skeleton className="h-16 w-full rounded-lg" />
      ) : view.status === "error" ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm text-destructive">{t("team.error")}</p>
          <Button onClick={view.retry} size="sm" variant="outline">
            {t("status.retry")}
          </Button>
        </div>
      ) : (
        <TeamBody
          battleNumber={battleNumber}
          estimate={estimate}
          objectives={objectives}
          nameOf={nameOf}
          onOptionsOpen={onOptionsOpen}
          team={view.team}
          unsynced={view.status === "unsynced"}
        />
      )}
    </section>
  )
}

function TeamBody({
  estimate,
  objectives,
  team,
  unsynced,
  nameOf,
  battleNumber,
  onOptionsOpen,
}: {
  team: QuestTeam
  unsynced: boolean
  nameOf: (unitId: string) => string
  battleNumber: number | null
  onOptionsOpen: (() => void) | undefined
  estimate: ReactElement | null
  objectives: ReactElement | null
}) {
  const { t, i18n } = useTranslation("quest")
  const [optionsOpen, setOptionsOpen] = useState(false)
  const number = numberFormat(i18n.language)
  const members = unsynced
    ? team.members.filter((member) => member.featured)
    : team.members
  return (
    <>
      <ul className="flex flex-col gap-1.5" data-testid="quest-team-members">
        {members.map((member) => (
          <li
            className="flex min-w-0 items-center gap-2 text-sm"
            data-featured={member.featured ? "true" : undefined}
            data-testid="quest-team-member"
            key={member.unitId}
          >
            <EntityIcon
              size="portrait-sm"
              alt=""
              className="shrink-0 rounded-full bg-portrait"
              src={characterIcon(member.unitId as UnitId)}
            />
            <span className="flex min-w-0 flex-1 items-center gap-1">
              <span className="min-w-0 truncate font-medium">
                {nameOf(member.unitId)}
              </span>
              <QuestRoleIcons roles={member.roles} />
            </span>
            {member.featured ? (
              <HintTrigger
                className="shrink-0"
                label={t("team.featured")}
                touchTarget
              >
                <PinIcon
                  aria-hidden
                  className="size-icon-sm text-muted-foreground"
                />
              </HintTrigger>
            ) : null}
            <ProgressionSummary
              className="shrink-0 flex-nowrap"
              data-testid="quest-team-progression"
              progression={member.progression}
              rank={member.rank}
            />
            {member.atCap ? null : (
              <span className="sr-only">{t("team.belowCap")}</span>
            )}
            {member.aboveCap ? (
              <QuestAboveCapHint
                capped={member}
                name={nameOf(member.unitId)}
                own={member.aboveCap}
              />
            ) : (
              <span aria-hidden className="size-icon-sm shrink-0" />
            )}
            {member.power === null ? null : (
              <span
                className="w-12 shrink-0 text-right text-xs text-muted-foreground tabular-nums"
                data-testid="quest-team-power"
              >
                {number.format(member.power)}
              </span>
            )}
          </li>
        ))}
      </ul>
      {unsynced ? null : (
        <TeamFooter
          estimate={estimate}
          onOptions={() => {
            setOptionsOpen(true)
            onOptionsOpen?.()
          }}
          team={team}
        />
      )}
      {optionsOpen ? (
        <QuestTeamOptionsDialog
          battleNumber={battleNumber}
          key={battleNumber ?? "none"}
          nameOf={nameOf}
          objectives={objectives}
          onOpenChange={setOptionsOpen}
          open
          team={team}
        />
      ) : null}
      {unsynced ? (
        <p
          className="text-sm text-muted-foreground"
          data-testid="quest-team-sync"
        >
          {t("team.sync")}
        </p>
      ) : (
        <>
          {team.eligibleCount < team.openSlots ? (
            <p className="text-sm" data-testid="quest-team-short">
              {t("team.short", {
                count: team.eligibleCount,
                slots: team.openSlots,
              })}
            </p>
          ) : null}
          {members.length < MIN_TEAM ? (
            <p
              className="text-sm text-destructive"
              data-testid="quest-team-min"
            >
              {t("team.minimum", { count: MIN_TEAM })}
            </p>
          ) : null}
          {team.powerUnavailable ? (
            <p
              className="text-sm text-muted-foreground"
              data-testid="quest-team-no-power"
            >
              {t("team.powerUnavailable")}
            </p>
          ) : null}
        </>
      )}
    </>
  )
}

/** The clear estimate (or the team power without one) and the "All N options" button. */
function TeamFooter({
  team,
  estimate,
  onOptions,
}: {
  team: QuestTeam
  estimate: ReactElement | null
  onOptions: () => void
}) {
  const { t, i18n } = useTranslation("quest")
  const number = numberFormat(i18n.language)
  // Off-objective units are only listed in the dialog, so they count as options too.
  const optionCount = team.eligibleCount + team.offObjective.length
  if (estimate === null && team.totalPower === null && optionCount === 0) {
    return null
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      {estimate === null ? (
        team.totalPower === null ? (
          <span />
        ) : (
          <p className="text-sm tabular-nums" data-testid="quest-team-total">
            {t("team.total", { power: number.format(team.totalPower) })}
          </p>
        )
      ) : (
        <div className="min-w-0 flex-1">{estimate}</div>
      )}
      {optionCount > 0 ? (
        <Button
          data-testid="quest-team-all-options"
          onClick={onOptions}
          size="sm"
          variant="outline"
        >
          {t("team.allOptions", { count: optionCount })}
        </Button>
      ) : null}
    </div>
  )
}
