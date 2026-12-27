import { useState } from "react"
import { useTranslation } from "react-i18next"
import { heroReleaseEventResourceIcon } from "@workspace/game-catalog"
import type { Rarity } from "@workspace/game-domain"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { Pressable } from "@workspace/ui/components/pressable"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import {
  CampaignGroupedList,
  EventLocationRow,
  EventPointsBadge,
  ListPagingControls,
  RaidState,
  useListPaging,
} from "@/features/daily-raids"
import type {
  EventBattlePoints,
  RaidLocationTarget,
} from "@/features/daily-raids"
import type { HreCampaignScoring } from "@/entities/hre-mission"
import { TeamUnitPortrait } from "@/entities/team"
import type { TeamUnitView } from "@/entities/team"
import { useNumberFormat } from "@/shared/lib"
import { CollapsibleSection, HowToRead } from "@/shared/ui"
import { useUnitName } from "@/shared/unit-name"

import type { ByHandBattle } from "../../model/hre-by-hand"
import type { PoweredUnit } from "../../model/hre-battle-points"
import { useHreByHand } from "../../model/use-hre-by-hand"
import { ByHandTeamsDialog } from "./by-hand-teams-dialog"

type ByHandProps = {
  scoring: HreCampaignScoring
  /** What a raid of each battle pays, and its skulls. */
  raids: EventBattlePoints
  rosterAt: (cap: Rarity | null) => readonly PoweredUnit[]
  /** Makes each battle's name open its enemies. */
  onShowLocation: (target: RaidLocationTarget) => void
}

/**
 * The battles worth playing by hand: with a team weak enough for 4 skulls, which still has a fair
 * chance to win, they pay more than a raid. Closed by default; the teams are searched once it opens.
 */
export function ByHandSection(props: ByHandProps) {
  const { t } = useTranslation("hre")
  const [open, setOpen] = useState(false)
  return (
    <CollapsibleSection
      onOpenChange={setOpen}
      open={open}
      summary={t("payoff.byHand.summary")}
      testId="hre-by-hand"
      title={t("payoff.byHand.title")}
      toggleTestId="hre-by-hand-toggle"
    >
      <ByHandList {...props} />
    </CollapsibleSection>
  )
}

function ByHandList({ scoring, raids, rosterAt, onShowLocation }: ByHandProps) {
  const { t } = useTranslation("hre")
  const state = useHreByHand(scoring, raids, rosterAt)
  const paging = useListPaging(
    state.status === "ready" ? state.battles : NO_BATTLES
  )
  const [teamsFor, setTeamsFor] = useState<ByHandBattle | null>(null)
  if (state.status !== "ready")
    return <RaidState state={state.status === "failed" ? "error" : "loading"} />
  const teamsLocation =
    teamsFor && state.locationsByBattleId.get(teamsFor.battleId)
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {t(
          state.battles.length > 0 ? "payoff.byHand.note" : "payoff.byHand.none"
        )}
      </p>
      {state.battles.length > 0 ? (
        <CampaignGroupedList
          battleIdOf={(battle) => battle.battleId}
          locationsByBattleId={state.locationsByBattleId}
          renderRow={(battle) => (
            <EventLocationRow
              battleId={battle.battleId}
              details={
                <ByHandDetails
                  battle={battle}
                  onShowTeams={() => setTeamsFor(battle)}
                />
              }
              fallbackLabel={battle.battleId}
              key={battle.battleId}
              location={state.locationsByBattleId.get(battle.battleId)}
              onShowLocation={onShowLocation}
              testId={`hre-by-hand-${battle.battleId}`}
            >
              <TeamPortraits battle={battle} unitView={state.unitView} />
            </EventLocationRow>
          )}
          rows={paging.visible}
          testId="hre-by-hand-list"
        />
      ) : null}
      <ListPagingControls paging={paging} testId="hre-by-hand-paging" />
      <HowToRead summary={t("payoff.byHand.howTitle")}>
        <ul className="list-disc space-y-1 pl-4">
          <li>{t("payoff.byHand.how.skulls")}</li>
          <li>{t("payoff.byHand.how.power")}</li>
          <li>{t("payoff.byHand.how.teams")}</li>
          <li>{t("payoff.byHand.how.points")}</li>
          <li>{t("payoff.byHand.how.chance")}</li>
          <li>{t("payoff.byHand.how.battles")}</li>
        </ul>
      </HowToRead>
      {teamsFor ? (
        <ByHandTeamsDialog
          battle={teamsFor}
          battleName={
            teamsLocation
              ? `${teamsLocation.campaignName} ${teamsLocation.nodeLabel}`.trim()
              : teamsFor.battleId
          }
          onClose={() => setTeamsFor(null)}
          unitView={state.unitView}
        />
      ) : null}
    </div>
  )
}

const NO_BATTLES: readonly ByHandBattle[] = []

/** The team's portraits; its names are the accessible name and the tooltip. */
function TeamPortraits({
  battle,
  unitView,
}: {
  battle: ByHandBattle
  unitView: (unitId: ByHandBattle["team"][number]) => TeamUnitView
}) {
  const unitName = useUnitName()
  const names = battle.team.map((id) => unitName("Character", id)).join(", ")
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Pressable
          aria-label={names}
          className="flex shrink-0 items-center gap-1 border-0 bg-transparent p-0"
          data-testid={`hre-by-hand-${battle.battleId}-team`}
        >
          {battle.team.map((id) => (
            <TeamUnitPortrait key={id} unit={unitView(id)} />
          ))}
        </Pressable>
      </TooltipTrigger>
      <TooltipContent>{names}</TooltipContent>
    </Tooltip>
  )
}

function ByHandDetails({
  battle,
  onShowTeams,
}: {
  battle: ByHandBattle
  onShowTeams: () => void
}) {
  const { t } = useTranslation("hre")
  const numbers = useNumberFormat({ maximumFractionDigits: 0 })
  const percent = useNumberFormat({ style: "percent" })
  return (
    <>
      <Button
        className="mr-auto"
        data-testid={`hre-by-hand-${battle.battleId}-teams`}
        onClick={onShowTeams}
        size="xs"
        variant="outline"
      >
        {t("payoff.byHand.teams.open")}
      </Button>
      <Badge className="tabular-nums" variant="outline">
        {t("payoff.byHand.power", {
          power: numbers.format(battle.teamPower),
          max: numbers.format(Math.floor(battle.maxPower)),
        })}
      </Badge>
      <Badge className="tabular-nums" variant="outline">
        {t("payoff.byHand.chance", { chance: percent.format(battle.chance) })}
      </Badge>
      <Badge className="tabular-nums" variant="outline">
        {t("payoff.byHand.raid", { points: numbers.format(battle.raidPoints) })}
      </Badge>
      <EventPointsBadge
        points={battle.points}
        pointsIcon={heroReleaseEventResourceIcon("points")}
      />
    </>
  )
}
