import { useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { ChevronDown } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Pressable } from "@workspace/ui/components/pressable"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { cn } from "@workspace/ui/lib/utils"

import {
  band,
  bandTextClass,
  displayName,
  fmtDecimal,
  fmtSignedPct,
} from "@/entities/guild-raid/performance"
import type { GuildRaidPlayerFigures } from "@/entities/guild-raid/performance"
import { EncounterIcon, useRaidBossDisplay } from "@/entities/raid-boss"
import { SegmentedControl, TruncatedText } from "@/shared/ui"

import { usePerformanceContext } from "../../model/performance-context"
import { useOpenPlayer } from "./use-open-player"
import type {
  BreakdownChip,
  BreakdownEnemyRow,
  BreakdownPlayerRow,
} from "../../model/performance-view"
import {
  byEfficiency,
  byEncounterOrder,
  perEnemy,
} from "../../model/performance-view"

type GuildRaidPlayerRef = GuildRaidPlayerFigures["player"]

const MODES = ["efficiency", "order", "enemy"] as const
type Mode = (typeof MODES)[number]

/** The breakdown's mode and Show all, kept by its parent so a player's view and Back keep them. */
export type BreakdownState = { mode: Mode; all: boolean }

/** Rows shown before "Show all". */
export const BREAKDOWN_ROWS = 8

const chipTone = {
  above: "border-band-above/50 bg-band-above/10",
  around: "border-band-around/50 bg-band-around/10",
  below: "border-band-below/50 bg-band-below/10",
} as const

function Chip({ chip }: { chip: BreakdownChip }) {
  const { locale } = usePerformanceContext()
  const display = useRaidBossDisplay()
  const name = display.encounterName(
    chip.enemy.unitSetId,
    chip.enemy.encounterIndex
  )
  const percent = fmtSignedPct(chip.pi, locale)
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full border py-0.5 pr-2.5 pl-0.5 text-xs font-medium",
        chipTone[chip.band],
        bandTextClass[chip.band]
      )}
      data-band={chip.band}
    >
      <EncounterIcon
        slot={chip.enemy.encounterIndex}
        unitSetId={chip.enemy.unitSetId}
      />
      <span className="sr-only">{name}</span>
      <span className="tabular-nums">{percent}</span>
    </span>
  )
}

/**
 * "Per-player boss breakdown": each player's encounters as band-coloured chips (best first, or in fight
 * order), or each encounter's players by band. 8 rows, then Show all; on a phone each row opens.
 */
export function Breakdown({
  players,
  state: { mode, all },
  onStateChange,
}: {
  players: readonly GuildRaidPlayerFigures[]
  state: BreakdownState
  onStateChange: (state: BreakdownState) => void
}) {
  const { t } = useTranslation("guildPerformance")
  const { summary } = usePerformanceContext()
  const isMobile = useIsMobile()

  const playerRows =
    mode === "efficiency"
      ? byEfficiency(players)
      : mode === "order"
        ? byEncounterOrder(players, summary)
        : []
  const enemyRows = mode === "enemy" ? perEnemy(players, summary) : []
  const total = mode === "enemy" ? enemyRows.length : playerRows.length
  const limit = all ? total : BREAKDOWN_ROWS
  const piOf = new Map(players.map((row) => [row.player.playerId, row.pi]))

  return (
    <section
      className="flex flex-col overflow-hidden rounded-lg border bg-card"
      data-testid="performance-breakdown"
    >
      <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
        <h2 className="text-lg font-semibold">
          {t("performance.breakdown.title")}
        </h2>
        <SegmentedControl<Mode>
          label={t("performance.breakdown.mode")}
          onValueChange={(next) => {
            onStateChange({ mode: next, all: false })
          }}
          options={MODES.map((value) => ({
            value,
            label: t(`performance.breakdown.modes.${value}`),
          }))}
          value={mode}
        />
        <span className="flex flex-wrap gap-x-3 text-xs md:ml-auto">
          <span className="text-band-above">
            {t("performance.breakdown.key.above")}
          </span>
          <span className="text-band-around">
            {t("performance.breakdown.key.around")}
          </span>
          <span className="text-band-below">
            {t("performance.breakdown.key.below")}
          </span>
        </span>
      </div>
      {mode === "enemy" ? (
        <EnemyRows mobile={isMobile} rows={enemyRows.slice(0, limit)} />
      ) : (
        <PlayerRows
          mobile={isMobile}
          piOf={piOf}
          rows={playerRows.slice(0, limit)}
        />
      )}
      {total > BREAKDOWN_ROWS ? (
        <Button
          className="mx-4 my-2 self-start"
          data-testid="performance-breakdown-toggle"
          onClick={() => onStateChange({ mode, all: !all })}
          variant="link"
        >
          {all
            ? t("performance.breakdown.showFewer", { rows: BREAKDOWN_ROWS })
            : t(
                mode === "enemy"
                  ? "performance.breakdown.showAllEncounters"
                  : "performance.breakdown.showAllPlayers",
                { count: total }
              )}
        </Button>
      ) : null}
    </section>
  )
}

function usePlayerName() {
  const { t } = useTranslation("guildPerformance")
  const { flags } = usePerformanceContext()
  return (player: GuildRaidPlayerRef) => {
    const who = displayName(player, flags)
    return who.kind === "named" ? who.label : t("damage.guildmate")
  }
}

/** A row that opens on a phone to show its content, and is always open on desktop. */
function Row({
  mobile,
  head,
  children,
  onSelect,
}: {
  mobile: boolean
  head: ReactNode
  children: ReactNode
  /** On desktop, makes the whole row a button, shaded on hover like a chart's bar. */
  onSelect?: () => void
}) {
  const [open, setOpen] = useState(false)
  if (!mobile && onSelect) {
    return (
      <li className="border-t px-2 py-0.5 first:border-t-0">
        <Pressable
          className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-2 py-1 text-left"
          onClick={onSelect}
          type="button"
        >
          {head}
          {children}
        </Pressable>
      </li>
    )
  }
  if (!mobile) {
    return (
      <li className="flex min-h-11 items-center gap-3 border-t px-4 py-1.5 first:border-t-0">
        {head}
        {children}
      </li>
    )
  }
  return (
    <li className="border-t first:border-t-0">
      <Pressable
        aria-expanded={open}
        className="flex min-h-12 w-full items-center gap-3 px-4 text-left"
        onClick={() => setOpen(!open)}
        type="button"
      >
        {head}
        <ChevronDown
          aria-hidden
          className={cn(
            "ml-auto size-icon-sm shrink-0 transition-transform",
            open && "rotate-180"
          )}
        />
      </Pressable>
      {open ? <div className="px-4 pb-3">{children}</div> : null}
    </li>
  )
}

function PlayerRows({
  rows,
  piOf,
  mobile,
}: {
  rows: readonly BreakdownPlayerRow[]
  piOf: ReadonlyMap<string, number | null>
  mobile: boolean
}) {
  const { t } = useTranslation("guildPerformance")
  const { locale } = usePerformanceContext()
  const nameOf = usePlayerName()
  const openPlayer = useOpenPlayer()
  return (
    <ul className="flex flex-col">
      {rows.map((row) => {
        const pi = piOf.get(row.player.playerId) ?? null
        return (
          <Row
            head={
              <>
                <span className="w-40 min-w-0 shrink-0">
                  <TruncatedText>{nameOf(row.player)}</TruncatedText>
                </span>
                {pi == null ? null : (
                  <span
                    className={cn(
                      "w-20 shrink-0 font-semibold tabular-nums",
                      bandTextClass[band(pi)]
                    )}
                  >
                    {t("performance.breakdown.pi", {
                      pi: fmtDecimal(pi, 2, locale),
                    })}
                  </span>
                )}
              </>
            }
            key={row.player.playerId}
            mobile={mobile}
            onSelect={() => openPlayer(row.player.playerId)}
          >
            <span className="flex flex-wrap items-center gap-1.5">
              {row.chips.map((chip) => (
                <Chip chip={chip} key={chip.key} />
              ))}
              {mobile ? (
                <Button
                  className="basis-full justify-start px-0"
                  onClick={() => openPlayer(row.player.playerId)}
                  variant="link"
                >
                  {t("performance.breakdown.open", {
                    name: nameOf(row.player),
                  })}
                </Button>
              ) : null}
            </span>
          </Row>
        )
      })}
    </ul>
  )
}

function EnemyRows({
  rows,
  mobile,
}: {
  rows: readonly BreakdownEnemyRow[]
  mobile: boolean
}) {
  const { t } = useTranslation("guildPerformance")
  const display = useRaidBossDisplay()
  const nameOf = usePlayerName()
  const names = (players: readonly GuildRaidPlayerRef[]) =>
    players.length === 0 ? "—" : players.map(nameOf).join(", ")
  const head = (row: BreakdownEnemyRow) => (
    <span className="flex w-48 min-w-0 shrink-0 items-center gap-2">
      <EncounterIcon
        slot={row.enemy.encounterIndex}
        unitSetId={row.enemy.unitSetId}
      />
      <TruncatedText>
        {display.encounterName(row.enemy.unitSetId, row.enemy.encounterIndex)}
      </TruncatedText>
    </span>
  )
  const BANDS = ["above", "around", "below"] as const
  if (mobile) {
    return (
      <ul className="flex flex-col">
        {rows.map((row) => (
          <Row head={head(row)} key={row.key} mobile>
            <div className="flex flex-col gap-1">
              {BANDS.map((key) => (
                <span className="min-w-0 text-sm" key={key}>
                  <span className={cn("font-medium", bandTextClass[key])}>
                    {t(`performance.breakdown.columns.${key}`)}:{" "}
                  </span>
                  {names(row[key])}
                </span>
              ))}
            </div>
          </Row>
        ))}
      </ul>
    )
  }
  // Read by column under the band headers, so a table: each name list sits under its band.
  return (
    <Table className="table-fixed">
      <TableHeader>
        <TableRow>
          <TableHead className="w-52 px-4">
            {t("performance.breakdown.encounter")}
          </TableHead>
          {BANDS.map((key) => (
            <TableHead className={bandTextClass[key]} key={key}>
              {t(`performance.breakdown.columns.${key}`)}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.key}>
            <TableCell className="px-4">{head(row)}</TableCell>
            {BANDS.map((key) => (
              <TableCell className="text-sm whitespace-normal" key={key}>
                {names(row[key])}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
