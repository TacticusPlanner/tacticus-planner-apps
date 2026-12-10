import { useId, useState } from "react"
import { useTranslation } from "react-i18next"
import { ChevronDown } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Checkbox } from "@workspace/ui/components/checkbox"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@workspace/ui/components/popover"

import type { GuildRaidSummary } from "@/entities/guild-raid/performance"
import {
  SearchableSelect,
  SearchField,
  ToolbarField,
  TruncatedText,
} from "@/shared/ui"

import type { PerformanceContext } from "../../model/performance-context"
import type { PerformanceView } from "../../model/performance-filters"

type Player = { id: string; label: string }

/** The season's players by label, from the layout's summary (which never excludes anyone). */
const playersOf = (summary: GuildRaidSummary): Player[] =>
  (summary.players ?? [])
    .map((row) => ({ id: row.player.playerId, label: row.player.label ?? "" }))
    .toSorted((a, b) => a.label.localeCompare(b.label))

/**
 * Performance's toolbar controls at Whole guild: the Player select (`pp`) and Exclude players (`px`).
 * Excluding the selected player clears the selection.
 */
export function PerformanceControls({
  summary,
  view,
  setView,
}: {
  summary: GuildRaidSummary
  view: PerformanceView
  setView: PerformanceContext["setView"]
}) {
  const { t } = useTranslation("guildPerformance")
  const players = playersOf(summary)
  const selectable = players.filter(
    (player) => !view.excluded.includes(player.id)
  )

  return (
    <>
      <ToolbarField
        label={t("performance.toolbar.player")}
        testId="performance-player-select"
      >
        <SearchableSelect<string>
          clearLabel={t("performance.player.back")}
          label={t("performance.toolbar.player")}
          onChange={(player) =>
            player ? setView({ player }) : setView({ player: null }, "back")
          }
          options={selectable.map((player) => ({
            value: player.id,
            label: player.label,
          }))}
          placeholder={t("performance.toolbar.wholeGuild")}
          searchPlaceholder={t("hitFilters.searchPlaceholder")}
          value={view.player ?? undefined}
        />
      </ToolbarField>
      <ToolbarField
        label={t("performance.toolbar.exclude")}
        testId="performance-exclude"
      >
        <ExcludePlayers
          excluded={view.excluded}
          onChange={(excluded) =>
            setView({
              excluded,
              player:
                view.player && excluded.includes(view.player)
                  ? null
                  : view.player,
            })
          }
          players={players}
        />
      </ToolbarField>
    </>
  )
}

function ExcludePlayers({
  players,
  excluded,
  onChange,
}: {
  players: readonly Player[]
  excluded: readonly string[]
  onChange: (excluded: string[]) => void
}) {
  const { t } = useTranslation("guildPerformance")
  const [query, setQuery] = useState("")
  const needle = query.trim().toLocaleLowerCase()
  const shown = needle
    ? players.filter((player) =>
        player.label.toLocaleLowerCase().includes(needle)
      )
    : players
  const toggle = (id: string, checked: boolean) =>
    onChange(
      checked
        ? [...excluded, id].toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0))
        : excluded.filter((value) => value !== id)
    )

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          aria-label={t("performance.toolbar.exclude")}
          className="justify-between"
          variant="outline"
        >
          {excluded.length === 0
            ? t("performance.toolbar.allPlayers")
            : t("performance.excludedCount", { count: excluded.length })}
          <ChevronDown aria-hidden className="size-icon-sm opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-3">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <PopoverTitle>{t("performance.toolbar.exclude")}</PopoverTitle>
            {excluded.length > 0 ? (
              <Button onClick={() => onChange([])} size="xs" variant="ghost">
                {t("filters.clear")}
              </Button>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            {t("performance.toolbar.excludeHint")}
          </p>
          {players.length > 8 ? (
            <SearchField
              label={t("performance.toolbar.searchPlayers")}
              onChange={setQuery}
              placeholder={t("hitFilters.searchPlaceholder")}
              value={query}
            />
          ) : null}
          <ul className="flex max-h-72 flex-col overflow-y-auto">
            {shown.map((player) => (
              <PlayerRow
                checked={excluded.includes(player.id)}
                key={player.id}
                label={player.label}
                onChange={(checked) => toggle(player.id, checked)}
              />
            ))}
          </ul>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function PlayerRow({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  const id = useId()
  return (
    <li>
      <label
        className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md interactive-surface px-1.5 py-1 pointer-coarse:min-h-12"
        htmlFor={id}
      >
        <Checkbox
          checked={checked}
          id={id}
          onCheckedChange={(next) => onChange(next === true)}
        />
        <TruncatedText className="text-sm">{label}</TruncatedText>
      </label>
    </li>
  )
}
