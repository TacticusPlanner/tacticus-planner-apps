import { useId, useState } from "react"
import { useTranslation } from "react-i18next"
import { Checkbox } from "@workspace/ui/components/checkbox"

import type { GuildRaidSummary } from "@/entities/guild-raid/performance"
import {
  FilterField,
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
 * Performance's toolbar control at Whole guild: the Player select (`pp`). Exclude players (`px`) is a
 * field of the Filters panel (`ExcludePlayersField`).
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
  )
}

/**
 * Exclude players (`px`), a field in the toolbar's Filters panel: it changes which hits count, so the
 * panel's badge counts it and its Clear filters resets it. Excluding the selected player clears it.
 */
export function ExcludePlayersField({
  summary,
  view,
  setView,
}: {
  summary: GuildRaidSummary
  view: PerformanceView
  setView: PerformanceContext["setView"]
}) {
  const { t } = useTranslation("guildPerformance")
  return (
    <FilterField label={t("performance.toolbar.exclude")}>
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
        players={playersOf(summary)}
      />
    </FilterField>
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
    <div className="flex flex-col gap-2" data-testid="performance-exclude">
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
