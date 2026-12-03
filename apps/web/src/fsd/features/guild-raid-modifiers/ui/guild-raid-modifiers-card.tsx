import { useId, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ChevronDown } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { Input } from "@workspace/ui/components/input"
import { Skeleton } from "@workspace/ui/components/skeleton"

import {
  AUTOMATIC_FILTER,
  guildRaidPerformanceQueries,
} from "@/entities/guild-raid/performance"
import {
  guildRaidSettingsQueries,
  useSaveGuildRaidModifiers,
} from "@/entities/guild-raid/setting"
import type {
  GuildRaidEncounterModifier,
  GuildRaidModifierChange,
} from "@/entities/guild-raid/setting"
import { EncounterIcon, useRaidBossDisplay } from "@/entities/raid-boss"
import { apiIssue } from "@/shared/api"
import { ConfirmationDialog, EmptyState, TruncatedText } from "@/shared/ui"

import {
  encounterKey,
  groupEncounters,
  planCopy,
} from "../model/copy-modifiers"

/** At most this many characters per modifier, as the API allows. */
const MODIFIER_MAX_LENGTH = 60

/**
 * Guild Settings' Boss and prime modifiers (spec: guild-raid-settings), for confirmed Leaders and
 * Co-Leaders: a text per Legendary and Mythic encounter of the latest stored season. A field saves its
 * encounter alone on Enter or when left; "Copy from season" takes an earlier season's texts.
 */
export function GuildRaidModifiersCard() {
  const { t } = useTranslation()
  const modifiersQuery = useQuery({
    ...guildRaidSettingsQueries.modifiers("latest"),
    retry: false,
  })
  const noSeason =
    apiIssue(modifiersQuery.error, "guildRaidSeasonNotFound") !== null
  const data = modifiersQuery.data

  let body
  if (modifiersQuery.isPending) {
    body = (
      <div
        className="flex flex-col gap-3"
        data-testid="guild-raid-modifiers-loading"
      >
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    )
  } else if (noSeason) {
    body = (
      <EmptyState
        description={t("guild.raidModifiers.noSeason")}
        testId="guild-raid-modifiers-empty"
      />
    )
  } else if (!data) {
    body = (
      <div className="flex flex-wrap items-center gap-3" role="alert">
        <p className="text-sm text-destructive">
          {t("guild.raidModifiers.loadFailed")}
        </p>
        <Button
          onClick={() => void modifiersQuery.refetch()}
          size="sm"
          variant="outline"
        >
          {t("guild.retry")}
        </Button>
      </div>
    )
  } else {
    body = <ModifierFields encounters={data.encounters} season={data.season} />
  }

  return (
    <Card data-testid="guild-raid-modifiers">
      <CardHeader>
        <CardTitle>{t("guild.raidModifiers.title")}</CardTitle>
        <CardDescription>
          {data
            ? t("guild.raidModifiers.description", { season: data.season })
            : t("guild.raidModifiers.descriptionNoSeason")}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">{body}</CardContent>
    </Card>
  )
}

function ModifierFields({
  season,
  encounters,
}: {
  season: number
  encounters: readonly GuildRaidEncounterModifier[]
}) {
  const { t } = useTranslation(["common", "progression"])
  const groups = groupEncounters(encounters)
  const { save } = useSaveGuildRaidModifiers()

  return (
    <>
      <CopyFromSeason encounters={encounters} save={save} season={season} />
      {encounters.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("guild.raidModifiers.noEncounters")}
        </p>
      ) : null}
      {groups.map((group) => (
        <section className="flex flex-col gap-2" key={group.key}>
          <h3 className="text-sm font-medium">
            {t("guild.raidModifiers.group", {
              rarity: t(`progression:rarities.${group.difficulty}`, {
                defaultValue: group.difficulty,
              }),
              set: group.set + 1,
            })}
          </h3>
          <ul className="grid gap-3 md:grid-cols-3">
            {group.encounters.map((encounter) => (
              <ModifierRow
                encounter={encounter}
                key={encounterKey(encounter)}
                onSave={(text) =>
                  save(season, [
                    {
                      difficulty: encounter.difficulty,
                      set: encounter.set,
                      encounterIndex: encounter.encounterIndex,
                      text,
                    },
                  ])
                }
              />
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

/** One encounter: its portrait and name above a draft that saves on Enter or blur and reverts on Escape. */
function ModifierRow({
  encounter,
  onSave,
}: {
  encounter: GuildRaidEncounterModifier
  onSave: (text: string) => Promise<unknown>
}) {
  const { t } = useTranslation()
  const display = useRaidBossDisplay()
  const id = useId()
  const stored = encounter.text ?? ""
  const [draft, setDraft] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  // The text a save is out for: Enter then blur must not send it twice.
  const sending = useRef<string | null>(null)
  const value = draft ?? stored
  const name = display.encounterName(
    encounter.unitSetId,
    encounter.encounterIndex
  )
  const role = t(
    `guild.raidModifiers.slots.${encounter.encounterIndex === 0 ? "boss" : encounter.encounterIndex === 1 ? "left" : "right"}`
  )

  const commit = () => {
    if (draft === null) return
    if (draft.trim() === stored.trim()) {
      setDraft(null)
      setFailed(false)
      return
    }
    if (sending.current === draft) return
    setFailed(false)
    const saved = draft
    sending.current = saved
    onSave(saved).then(
      // Typing that went on while the save was out stays a draft.
      () => {
        sending.current = null
        setDraft((current) => (current === saved ? null : current))
      },
      () => {
        sending.current = null
        setFailed(true)
      }
    )
  }

  return (
    <li className="flex min-w-0 flex-col gap-1.5">
      <label className="flex min-w-0 items-center gap-2" htmlFor={id}>
        <EncounterIcon
          size="portrait-sm"
          slot={encounter.encounterIndex}
          unitSetId={encounter.unitSetId}
        />
        <span className="flex min-w-0 flex-col">
          <TruncatedText className="text-sm font-medium">{name}</TruncatedText>
          <span className="text-xs text-muted-foreground">{role}</span>
        </span>
      </label>
      <div className="flex min-w-0 flex-col gap-1">
        <Input
          aria-invalid={failed || undefined}
          id={id}
          maxLength={MODIFIER_MAX_LENGTH}
          onBlur={commit}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault()
              commit()
            } else if (event.key === "Escape") {
              event.preventDefault()
              setDraft(null)
              setFailed(false)
            }
          }}
          placeholder={t("guild.raidModifiers.placeholder")}
          value={value}
        />
        {failed ? (
          <p className="text-sm text-destructive" role="alert">
            {t("guild.raidModifiers.saveFailed")}
          </p>
        ) : null}
      </div>
    </li>
  )
}

function CopyFromSeason({
  season,
  encounters,
  save,
}: {
  season: number
  encounters: readonly GuildRaidEncounterModifier[]
  save: (
    season: number,
    changes: readonly GuildRaidModifierChange[]
  ) => Promise<unknown>
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  // The guild's stored seasons come with any summary read; the automatic one is cached by the pages.
  const seasonsQuery = useQuery({
    ...guildRaidPerformanceQueries.summary("latest", AUTOMATIC_FILTER),
    retry: false,
  })
  const earlier = (seasonsQuery.data?.seasons ?? []).filter(
    (stored) => stored.season < season
  )
  const [pending, setPending] = useState<{
    from: number
    changes: GuildRaidModifierChange[]
    replaced: number
  } | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const apply = (changes: GuildRaidModifierChange[]) =>
    save(season, changes).then(
      () => setMessage(null),
      () => setMessage(t("guild.raidModifiers.copyFailed"))
    )

  const pick = async (from: number) => {
    setMessage(null)
    let source
    try {
      source = await queryClient.query(guildRaidSettingsQueries.modifiers(from))
    } catch {
      setMessage(t("guild.raidModifiers.copyFailed"))
      return
    }
    const plan = planCopy(encounters, source.encounters)
    if (plan.changes.length === 0) {
      setMessage(t("guild.raidModifiers.copyNothing", { season: from }))
    } else if (plan.replaced > 0) {
      setPending({ from, ...plan })
    } else {
      void apply(plan.changes)
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              data-testid="guild-raid-modifiers-copy"
              disabled={earlier.length === 0}
              size="sm"
              variant="outline"
            >
              {t("guild.raidModifiers.copy")}
              <ChevronDown aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {earlier.map((stored) => (
              <DropdownMenuItem
                key={stored.season}
                onSelect={() => void pick(stored.season)}
              >
                {t("guild.raidModifiers.season", { season: stored.season })}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {message ? (
        <p className="text-sm text-muted-foreground" role="status">
          {message}
        </p>
      ) : null}
      <ConfirmationDialog
        cancelLabel={t("guild.raidModifiers.replace.cancel")}
        confirmLabel={t("guild.raidModifiers.replace.confirm")}
        confirmVariant="default"
        data-testid="guild-raid-modifiers-replace"
        description={t("guild.raidModifiers.replace.description", {
          season: pending?.from,
        })}
        open={pending !== null}
        title={t("guild.raidModifiers.replace.title", {
          count: pending?.replaced ?? 0,
        })}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending) void apply(pending.changes)
          setPending(null)
        }}
      />
    </div>
  )
}
