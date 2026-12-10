import { Fragment, useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Check, Pin } from "lucide-react"
import { characterIcon, powerIcon } from "@workspace/game-catalog"
import type { Progression, Rank, UnitId } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import {
  EntityIcon,
  ListDivider,
  ProgressionSummary,
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

import { questPickedPower, toggleQuestPick } from "../model/quest-team"
import type {
  QuestTeam,
  QuestUnitLevel,
  QuestUnitRole,
} from "../model/quest-team"
import { QuestAboveCapHint } from "./quest-above-cap-hint"
import { QuestRoleIcons } from "./quest-role-icons"

/**
 * Every unit eligible for a quest battle, strongest first at the tier cap, each with its rarity,
 * stars and rank at the cap, with the featured hero pinned on top; the allowed-faction units that
 * break an objective follow below a divider. Starts from the suggested team; picks only compare the
 * team power in the footer and are not saved. The battle's objectives head the list, and each unit
 * shows its healer, mechanic and summoner roles (feedback round 4).
 */
export function QuestTeamOptionsDialog({
  open,
  onOpenChange,
  team,
  battleNumber,
  nameOf,
  objectives = null,
}: {
  /** The battle's objective chips, shown above the units. */
  objectives?: ReactNode
  open: boolean
  onOpenChange: (open: boolean) => void
  team: QuestTeam
  battleNumber: number | null
  nameOf: (unitId: string) => string
}) {
  const { t, i18n } = useTranslation("quest")
  const number = numberFormat(i18n.language)
  const featured = team.members.find((member) => member.featured)
  const suggested = team.members
    .filter((member) => !member.featured)
    .map((member) => member.unitId)
  const [picked, setPicked] = useState<string[]>(suggested)
  const options = [...team.eligible, ...team.offObjective]
  const power = questPickedPower(featured?.power ?? null, options, picked)

  return (
    <ResponsiveDialog
      data-testid="quest-team-options"
      width="form"
      onOpenChange={onOpenChange}
      open={open}
    >
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>
          {t("team.optionsTitle", { number: battleNumber ?? "" })}
        </ResponsiveDialogTitle>
        <ResponsiveDialogDescription>
          {t("team.optionsHint")}
        </ResponsiveDialogDescription>
      </ResponsiveDialogHeader>
      <ResponsiveDialogBody>
        {objectives === null ? null : (
          <div className="mb-3" data-testid="quest-team-options-objectives">
            {objectives}
          </div>
        )}
        <ol className="flex flex-col gap-1.5">
          {featured ? (
            <li>
              <OptionRow
                aboveCap={featured.aboveCap}
                atCap={featured.atCap}
                lead={
                  <Pin aria-hidden className="size-icon text-(--primary)" />
                }
                name={`${nameOf(featured.unitId)} · ${t("team.featured")}`}
                progression={featured.progression}
                rank={featured.rank}
                roles={featured.roles}
                selected
                unitId={featured.unitId}
              />
            </li>
          ) : null}
          {options.map((option, index) => {
            const selected = picked.includes(option.unitId)
            return (
              <Fragment key={option.unitId}>
                {index === team.eligible.length ? (
                  <li>
                    <ListDivider
                      className="mt-2"
                      data-testid="quest-team-options-off-objective"
                      label={t("team.offObjective", {
                        count: team.offObjective.length,
                      })}
                    />
                  </li>
                ) : null}
                <li>
                  <OptionRow
                    aboveCap={option.aboveCap}
                    atCap={option.atCap}
                    lead={
                      selected ? (
                        <Check
                          aria-hidden
                          className="size-icon text-(--primary)"
                          data-testid="quest-team-option-selected"
                        />
                      ) : (
                        index + 1
                      )
                    }
                    name={nameOf(option.unitId)}
                    onPress={() =>
                      setPicked((current) =>
                        toggleQuestPick(current, option.unitId, team.openSlots)
                      )
                    }
                    progression={option.progression}
                    rank={option.rank}
                    roles={option.roles}
                    selected={selected}
                    unitId={option.unitId}
                  />
                </li>
              </Fragment>
            )
          })}
        </ol>
      </ResponsiveDialogBody>
      <ResponsiveDialogFooter>
        <p
          className="inline-flex items-center gap-1 text-sm tabular-nums max-md:basis-full md:mr-auto"
          data-testid="quest-team-options-power"
        >
          <EntityIcon size="icon" alt="" src={powerIcon()} />
          {t("team.optionsSelected", {
            count: picked.length,
            slots: team.openSlots,
            power: power === null ? "–" : number.format(power),
          })}
        </p>
        <Button onClick={() => setPicked(suggested)} variant="ghost">
          {t("team.optionsReset")}
        </Button>
        <Button onClick={() => onOpenChange(false)}>
          {t("team.optionsDone")}
        </Button>
      </ResponsiveDialogFooter>
    </ResponsiveDialog>
  )
}

function OptionRow({
  unitId,
  name,
  progression,
  rank,
  atCap,
  aboveCap,
  selected,
  lead,
  onPress,
  roles,
}: {
  roles: readonly QuestUnitRole[]
  unitId: string
  name: string
  progression: Progression
  rank: Rank
  atCap: boolean
  aboveCap: QuestUnitLevel | null
  selected: boolean
  lead: ReactNode
  onPress?: () => void
}) {
  const { t } = useTranslation("quest")
  const body = (
    <>
      <span className="flex w-6 shrink-0 justify-end text-xs text-muted-foreground tabular-nums">
        {lead}
      </span>
      <EntityIcon
        size="portrait-sm"
        alt=""
        className="shrink-0 rounded-full bg-portrait"
        src={characterIcon(unitId as UnitId)}
      />
      <span className="flex min-w-0 flex-1 items-center gap-1">
        <span className="min-w-0 truncate">{name}</span>
        <QuestRoleIcons roles={roles} />
      </span>
      <ProgressionSummary
        className="shrink-0 flex-nowrap"
        data-testid="quest-team-option-progression"
        progression={progression}
        rank={rank}
      />
      {atCap ? null : <span className="sr-only">{t("team.belowCap")}</span>}
    </>
  )
  const inner = "flex min-w-0 flex-1 items-center gap-2 py-1.5 pl-2 text-left"
  // The "lowered by the cap" mark is its own button, so it sits beside the row's checkbox, not in it.
  return (
    <div
      className={cn(
        "flex w-full items-center gap-2 rounded-md border pr-2 text-sm",
        selected && "border-primary/60 bg-primary/10"
      )}
      data-testid="quest-team-option"
      data-unit={unitId}
    >
      {onPress ? (
        <Pressable
          // Picking several, so each item is a checkbox (ui-style-guide rule 3).
          role="checkbox"
          aria-checked={selected}
          className={cn(inner, "rounded-md")}
          data-testid="quest-team-option-toggle"
          onClick={onPress}
        >
          {body}
        </Pressable>
      ) : (
        <div className={inner}>{body}</div>
      )}
      {aboveCap ? (
        <QuestAboveCapHint
          capped={{ progression, rank }}
          name={name}
          own={aboveCap}
        />
      ) : (
        <span aria-hidden className="size-icon-sm shrink-0" />
      )}
    </div>
  )
}
