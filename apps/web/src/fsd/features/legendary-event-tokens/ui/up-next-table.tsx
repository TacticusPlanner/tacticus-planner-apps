import { useTranslation } from "react-i18next"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { cn } from "@workspace/ui/lib/utils"

import { LANE_TONE } from "@/entities/legendary-event"
import type {
  EventUnitChipData,
  LegendaryEvent,
} from "@/entities/legendary-event"
import { useNumberFormat } from "@/shared/lib"
import { TruncatedText } from "@/shared/ui"

import { lineupMemberIds } from "../lib/lineup-variants"
import { gainsFromSteps } from "../lib/mission-gains"
import type { TokenMissionStep } from "../lib/mission-order"
import type { UpNextGroup } from "../lib/token-groups"
import { tokenClearBand } from "../lib/token-plan-view"
import type { TeamClearDepth } from "../lib/token-plan-view"
import { BattleInfoButton } from "./battle-info"
import { LineupSwapsLine } from "./lineup-swaps-line"
import { TokenObjectives } from "./token-objectives"
import { TokenMissionsPopover, TokenTeamPopover } from "./token-popovers"

/**
 * The Next token card's schedule (REQ-176): the tokens after the next one as a table, one row
 * each, with its plan number, battle, the cells it clears, its team (portraits opening the team's
 * details), its points and the running total (a bare number under the Total header, so it fits at 1024px), like V1 Tokenomics' table. On a phone the table keeps
 * three columns (#, battle, points): the battle cell carries the team and the cells on a second
 * line, and the running total stays in the Token plan, so it never scrolls sideways at 360px. A
 * row is one token or a run of one team's next battles (`groupUpNext`, LE audit 4 R9).
 */
export function UpNextTable({
  event,
  groups,
  steps,
  membersByTeam,
  depthByTeam,
  chipOf,
  isMobile,
}: {
  event: Pick<LegendaryEvent, "alpha" | "beta" | "gamma">
  groups: readonly UpNextGroup[]
  /** Per plan index, the missions each token moves (Missions order only). */
  steps: readonly (readonly TokenMissionStep[])[] | undefined
  membersByTeam: ReadonlyMap<string, readonly string[]>
  depthByTeam: ReadonlyMap<string, TeamClearDepth>
  chipOf: (unitId: string) => EventUnitChipData
  isMobile: boolean
}) {
  const { t } = useTranslation("legendaryEvents")
  const number = useNumberFormat()
  const head = "h-8 text-xs font-medium text-muted-foreground"
  return (
    <Table
      aria-labelledby="next-token-up-next-title"
      className={isMobile ? "text-base pointer-fine:text-sm" : "text-sm"}
      data-testid="up-next-table"
    >
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className={cn(head, "w-8 pl-0")}>
            {t("tokenPlan.nextToken.columns.number")}
          </TableHead>
          <TableHead className={head}>
            {t("tokenPlan.nextToken.columns.battle")}
          </TableHead>
          {isMobile ? null : (
            <>
              <TableHead className={head}>
                {t("tokenPlan.nextToken.columns.clears")}
              </TableHead>
              <TableHead className={head}>
                {t("tokenPlan.nextToken.columns.team")}
              </TableHead>
            </>
          )}
          <TableHead className={cn(head, "text-right", isMobile && "pr-0")}>
            {t("tokenPlan.nextToken.columns.points")}
          </TableHead>
          {isMobile ? null : (
            <TableHead className={cn(head, "pr-0 text-right")}>
              {t("tokenPlan.nextToken.columns.total")}
            </TableHead>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {groups.map((group) => {
          const [first] = group.entries
          const last = group.entries.at(-1)
          if (!first || !last) return null
          const { token, index } = first
          const size = group.entries.length
          // The lane's colour dot before the battle (feedback Dec 10, run tab A).
          const battle = (
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <span
                aria-hidden="true"
                className={cn(
                  "size-2 shrink-0 rounded-full",
                  LANE_TONE[token.laneId].fill
                )}
                data-testid="up-next-lane-dot"
              />
              <BattleInfoButton
                battleIndex={token.battleIndex}
                laneId={token.laneId}
              >
                {size === 1
                  ? t("tokenPlan.nextToken.battle", {
                      lane: t(`lanes.${token.laneId}`),
                      battle: token.battleIndex + 1,
                    })
                  : t("tokenPlan.nextToken.battles", {
                      lane: t(`lanes.${token.laneId}`),
                      from: token.battleIndex + 1,
                      to: last.token.battleIndex + 1,
                    })}
              </BattleInfoButton>
            </span>
          )
          const stepsOf = steps?.[index]
          const cells = (
            <span className="flex min-w-0 flex-wrap items-center gap-2">
              <TokenObjectives
                clearedIds={token.clearedIds}
                compact
                lane={event[token.laneId]}
              />
              {token.maybe ? (
                <span
                  className="text-xs text-warning-foreground"
                  data-testid="up-next-maybe"
                >
                  {t("tokenPlan.plan.maybe")}
                </span>
              ) : null}
              {!token.maybe &&
              tokenClearBand(
                depthByTeam.get(token.teamId),
                token.battleIndex
              ) === "likely" ? (
                <span
                  className="text-xs text-warning-foreground"
                  data-testid="up-next-likely"
                >
                  {t("tokenPlan.nextToken.clear.likely")}
                </span>
              ) : null}
              {size > 1 ? (
                <span
                  className="text-xs text-muted-foreground"
                  data-testid="up-next-group-size"
                >
                  {t("tokenPlan.nextToken.tokens", { count: size })}
                </span>
              ) : null}
              {stepsOf ? (
                <TokenMissionsPopover
                  gains={gainsFromSteps(stepsOf)}
                  testId={`token-plan-row-missions-${index}`}
                />
              ) : null}
              <LineupSwapsLine
                compact
                swaps={token.lineupSwaps}
                testId="up-next-swaps"
              />
            </span>
          )
          const team = (
            <span className="flex min-w-0 items-center gap-1">
              <TokenTeamPopover
                depth={depthByTeam.get(token.teamId)}
                members={lineupMemberIds(
                  membersByTeam.get(token.teamId) ?? [],
                  token.lineupSwaps
                ).map((unitId) => chipOf(unitId))}
                size={isMobile ? "xsTight" : "xs"}
                teamName={token.teamName}
                testId="up-next-team"
              />
              {isMobile ? null : (
                <TruncatedText
                  className="min-w-0"
                  data-testid="up-next-team-name"
                >
                  {token.teamName}
                </TruncatedText>
              )}
            </span>
          )
          const points = (
            <span className="font-medium tabular-nums">
              {t("tokenPlan.plan.points", {
                points: number.format(group.points),
              })}
            </span>
          )
          const running = (
            <span className="text-muted-foreground tabular-nums">
              {number.format(last.token.runningPoints)}
            </span>
          )
          return (
            <TableRow
              data-index={index}
              data-size={size}
              data-team={token.teamId}
              data-testid="up-next-row"
              key={index}
            >
              <TableCell
                className={cn(
                  "pl-0 text-muted-foreground tabular-nums",
                  isMobile && "align-top"
                )}
              >
                {size === 1 ? index + 1 : `${index + 1}–${last.index + 1}`}
              </TableCell>
              {isMobile ? (
                <>
                  <TableCell className="whitespace-normal">
                    <span className="flex min-w-0 flex-col gap-1">
                      <span>{battle}</span>
                      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        {team}
                        {cells}
                      </span>
                    </span>
                  </TableCell>
                  <TableCell className="pr-0 text-right align-top">
                    {points}
                  </TableCell>
                </>
              ) : (
                <>
                  <TableCell>{battle}</TableCell>
                  <TableCell>{cells}</TableCell>
                  <TableCell className="max-w-56">{team}</TableCell>
                  <TableCell className="text-right">{points}</TableCell>
                  <TableCell className="pr-0 text-right">{running}</TableCell>
                </>
              )}
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
