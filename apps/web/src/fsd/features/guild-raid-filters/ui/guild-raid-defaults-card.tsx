import { useId, useState } from "react"
import { useTranslation } from "react-i18next"
import { useQuery } from "@tanstack/react-query"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Label } from "@workspace/ui/components/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Switch } from "@workspace/ui/components/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"

import {
  AUTOMATIC_FILTER,
  guildRaidPerformanceQueries,
} from "@/entities/guild-raid/performance"
import type { GuildRaidBossPick } from "@/entities/guild-raid/performance"
import {
  BUILT_PAGES,
  canHidePage,
  guildRaidSettingsQueries,
  isBuiltPage,
  useSaveGuildRaidSettings,
} from "@/entities/guild-raid/setting"
import type {
  GuildRaidPage,
  GuildRaidPrivacy,
  GuildRaidSettings,
} from "@/entities/guild-raid/setting"
import { useRaidBossDisplay } from "@/entities/raid-boss"
import { apiIssue } from "@/shared/api"
import { dateTimeFormat, useDateLocale } from "@/shared/lib"
import { SegmentedControl } from "@/shared/ui"

import { BossSetPicker } from "./boss-set-picker"
import { GuildRaidFilterFields } from "./guild-raid-filter-fields"

type RoleGroup = keyof GuildRaidSettings["firstPage"]
type HiddenGroup = keyof GuildRaidSettings["hiddenPages"]
type BossMode = "auto" | "custom"

/**
 * Guild Settings' Raid defaults (spec: guild-raid-settings), for confirmed Leaders and Co-Leaders: the
 * first Guild Raid page per role group, which pages Officers and Members see, what others' top hits hide
 * below Whole guild, and the default filters every Guild Raid page opens with. Each
 * field saves as it changes; a failed save puts the stored value back.
 */
export function GuildRaidDefaultsCard() {
  const { t } = useTranslation()
  const settingsQuery = useQuery(guildRaidSettingsQueries.settings())
  const form = useSaveGuildRaidSettings()
  const settings = settingsQuery.data

  return (
    <Card data-testid="guild-raid-defaults">
      <CardHeader>
        <CardTitle>{t("guild.raidDefaults.title")}</CardTitle>
        <CardDescription>{t("guild.raidDefaults.description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {settings ? (
          <DefaultsFields
            change={form.change}
            settings={settings}
            state={form.state}
          />
        ) : settingsQuery.isError ? (
          <div className="flex flex-wrap items-center gap-3" role="alert">
            <p className="text-sm text-destructive">
              {t("guild.raidDefaults.loadFailed")}
            </p>
            <Button
              onClick={() => void settingsQuery.refetch()}
              size="sm"
              variant="outline"
            >
              {t("guild.retry")}
            </Button>
          </div>
        ) : (
          <div
            className="flex flex-col gap-3"
            data-testid="guild-raid-defaults-loading"
          >
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function DefaultsFields({
  settings,
  change,
  state,
}: {
  settings: GuildRaidSettings
  change: ReturnType<typeof useSaveGuildRaidSettings>["change"]
  state: ReturnType<typeof useSaveGuildRaidSettings>["state"]
}) {
  const { t } = useTranslation()
  const filter = settings.defaultFilter

  return (
    <>
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-medium">
          {t("guild.raidDefaults.firstPage.title")}
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {(["leaders", "members"] as const).map((group) => (
            <FirstPageSelect
              group={group}
              key={group}
              onChange={(page) =>
                change((current) => ({
                  ...current,
                  firstPage: { ...current.firstPage, [group]: page },
                }))
              }
              value={settings.firstPage[group]}
            />
          ))}
        </div>
      </section>
      <PageVisibility
        hiddenPages={settings.hiddenPages}
        onChange={(group, page, shown) =>
          change((current) => {
            const list = current.hiddenPages[group].filter(
              (hidden) => hidden !== page
            )
            return {
              ...current,
              hiddenPages: {
                ...current.hiddenPages,
                [group]: shown ? list : [...list, page],
              },
            }
          })
        }
      />
      <PrivacyFields
        onChange={(privacy) => change((current) => ({ ...current, privacy }))}
        privacy={settings.privacy}
      />
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-medium">
          {t("guild.raidDefaults.filters.title")}
        </h3>
        <GuildRaidFilterFields
          bosses={
            <BossesDefault
              onChange={(bosses) =>
                change((current) => ({
                  ...current,
                  defaultFilter: { ...current.defaultFilter, bosses },
                }))
              }
              value={filter.bosses}
            />
          }
          filter={filter}
          onChange={(next) =>
            change((current) => ({ ...current, defaultFilter: next }))
          }
        />
      </section>
      <LastChange settings={settings} />
      {state === "failed" ? (
        <p className="text-sm text-destructive" role="alert">
          {t("guild.raidDefaults.saveFailed")}
        </p>
      ) : state === "conflict" ? (
        <p className="text-sm text-destructive" role="alert">
          {t("guild.raidDefaults.conflict")}
        </p>
      ) : null}
    </>
  )
}

/**
 * Which built Guild Raid pages Officers and Members see: a switch per page and role group, on when the
 * group sees it. Leaders and Co-Leaders see every page, and everyone sees Your overview.
 */
function PageVisibility({
  hiddenPages,
  onChange,
}: {
  hiddenPages: GuildRaidSettings["hiddenPages"]
  onChange: (group: HiddenGroup, page: GuildRaidPage, shown: boolean) => void
}) {
  const { t } = useTranslation()
  const groups = ["officers", "members"] as const

  return (
    <section
      className="flex flex-col gap-3"
      data-testid="guild-raid-page-visibility"
    >
      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-medium">
          {t("guild.raidDefaults.visibility.title")}
        </h3>
        <p className="text-sm text-muted-foreground">
          {t("guild.raidDefaults.visibility.hint")}
        </p>
      </div>
      <Table className="max-w-md">
        <TableHeader>
          <TableRow>
            <TableHead>{t("guild.raidDefaults.visibility.page")}</TableHead>
            {groups.map((group) => (
              <TableHead className="w-24 text-center" key={group}>
                {t(`guild.raidDefaults.visibility.${group}`)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {BUILT_PAGES.filter(canHidePage).map((page) => (
            <TableRow key={page}>
              <TableHead className="font-medium text-foreground" scope="row">
                {t(`guild.raidDefaults.pages.${page}`)}
              </TableHead>
              {groups.map((group) => (
                <TableCell className="text-center" key={group}>
                  <Switch
                    aria-label={t("guild.raidDefaults.visibility.toggle", {
                      page: t(`guild.raidDefaults.pages.${page}`),
                      group: t(`guild.raidDefaults.visibility.${group}`),
                    })}
                    checked={!hiddenPages[group].includes(page)}
                    data-testid={`guild-raid-visibility-${page}-${group}`}
                    onCheckedChange={(checked) =>
                      onChange(group, page, checked)
                    }
                  />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  )
}

const TEAM_MINIMUMS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const

/**
 * What callers below Whole guild see on others' top hits: how many players must have used a team before
 * it shows (1 shows every team; the team breakdown follows it too), and whether the hits are named.
 */
function PrivacyFields({
  privacy,
  onChange,
}: {
  privacy: GuildRaidPrivacy
  onChange: (privacy: GuildRaidPrivacy) => void
}) {
  const { t } = useTranslation()
  const minimumId = useId()
  const namesId = useId()

  return (
    <section className="flex flex-col gap-3" data-testid="guild-raid-privacy">
      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-medium">
          {t("guild.raidDefaults.privacy.title")}
        </h3>
        <p className="text-sm text-muted-foreground">
          {t("guild.raidDefaults.privacy.hint")}
        </p>
      </div>
      <div className="flex max-w-md flex-col gap-1.5">
        <Label htmlFor={minimumId}>
          {t("guild.raidDefaults.privacy.teamMinimum")}
        </Label>
        <Select
          onValueChange={(next) => {
            const teamMinimumPlayers = Number(next)
            if (teamMinimumPlayers !== privacy.teamMinimumPlayers) {
              onChange({ ...privacy, teamMinimumPlayers })
            }
          }}
          value={String(privacy.teamMinimumPlayers)}
        >
          <SelectTrigger
            className="w-full"
            data-testid="guild-raid-team-minimum"
            id={minimumId}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            {TEAM_MINIMUMS.map((minimum) => (
              <SelectItem key={minimum} value={String(minimum)}>
                {minimum === 1
                  ? t("guild.raidDefaults.privacy.everyTeam")
                  : t("guild.raidDefaults.privacy.teamMinimumOption", {
                      minimum,
                    })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          {t("guild.raidDefaults.privacy.teamMinimumHint")}
        </p>
      </div>
      <div className="flex min-h-12 max-w-md items-center justify-between gap-3">
        <Label htmlFor={namesId}>
          {t("guild.raidDefaults.privacy.showNames")}
        </Label>
        <Switch
          checked={privacy.showNames}
          data-testid="guild-raid-show-names"
          id={namesId}
          onCheckedChange={(showNames) => onChange({ ...privacy, showNames })}
        />
      </div>
    </section>
  )
}

function FirstPageSelect({
  group,
  value,
  onChange,
}: {
  group: RoleGroup
  value: GuildRaidPage
  onChange: (page: GuildRaidPage) => void
}) {
  const { t } = useTranslation()
  const id = useId()
  const pageName = (page: GuildRaidPage) =>
    t(`guild.raidDefaults.pages.${page}`)

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id}>{t(`guild.raidDefaults.firstPage.${group}`)}</Label>
      <Select
        onValueChange={(next) => {
          if (next !== value) onChange(next as GuildRaidPage)
        }}
        value={value}
      >
        <SelectTrigger
          className="w-full"
          data-testid={`guild-raid-first-page-${group}`}
          id={id}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          {isBuiltPage(value) ? null : (
            <SelectItem disabled value={value}>
              {t("guild.raidDefaults.firstPage.comingSoon", {
                page: pageName(value),
              })}
            </SelectItem>
          )}
          {BUILT_PAGES.map((page) => (
            <SelectItem key={page} value={page}>
              {pageName(page)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

/**
 * Bosses: Automatic (the API's pick, the two highest rarities with a boss hit) or a custom boss ×
 * rarity pick on the latest stored season's grid. A custom pick keeps at least one pair.
 */
function BossesDefault({
  value,
  onChange,
}: {
  value: readonly GuildRaidBossPick[] | null
  onChange: (bosses: GuildRaidBossPick[] | null) => void
}) {
  const { t } = useTranslation(["common", "guildPerformance", "progression"])
  const display = useRaidBossDisplay()
  const [emptied, setEmptied] = useState(false)
  // The latest stored season's bosses, read with the automatic filter: its pick seeds a switch to Custom.
  const seasonQuery = useQuery({
    ...guildRaidPerformanceQueries.summary("latest", AUTOMATIC_FILTER),
    retry: false,
  })
  const season = seasonQuery.data
  const noSeason =
    apiIssue(seasonQuery.error, "guildRaidSeasonNotFound") !== null
  const mode: BossMode = value === null ? "auto" : "custom"
  // Custom needs bosses with hits to pick from; the automatic pick alone (the loop) comes from the catalog.
  const customUnavailable = !season || season.availableBosses.length === 0
  // Why Custom is out of reach: no stored season, a stored season without a boss hit yet, or still loading.
  const unavailableReason = noSeason
    ? t("guild.raidDefaults.bosses.noSeason")
    : season
      ? t("guild.raidDefaults.bosses.noBossHits", { season: season.season })
      : t("guild.raidDefaults.bosses.loading")

  const missing =
    value && season
      ? value.filter((pick) =>
          season.availableBosses.every(
            (pair) =>
              pair.bossId !== pick.bossId || pair.difficulty !== pick.difficulty
          )
        )
      : []

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <SegmentedControl<BossMode>
        label={t("guildPerformance:filters.bosses")}
        onValueChange={(next) => {
          setEmptied(false)
          if (next === mode) return
          if (next === "auto") onChange(null)
          else if (season) onChange(customSeed(season))
        }}
        options={[
          { value: "auto", label: t("guild.raidDefaults.bosses.auto") },
          {
            value: "custom",
            label: t("guild.raidDefaults.bosses.custom"),
            disabledReason:
              mode === "auto" && customUnavailable
                ? unavailableReason
                : undefined,
          },
        ]}
        testId="guild-raid-defaults-bosses"
        value={mode}
      />
      {mode === "auto" ? (
        <p className="text-sm text-muted-foreground">
          {customUnavailable && (noSeason || season)
            ? unavailableReason
            : t("guild.raidDefaults.bosses.autoHint")}
        </p>
      ) : season ? (
        <>
          <BossSetPicker
            available={season.availableBosses}
            onChange={(picks) => {
              if (picks.length === 0) {
                setEmptied(true)
                return
              }
              setEmptied(false)
              onChange(picks)
            }}
            picked={value ?? []}
          />
          {emptied ? (
            <p className="text-sm text-muted-foreground" role="status">
              {t("guild.raidDefaults.bosses.keepOne")}
            </p>
          ) : null}
          {missing.length > 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("guild.raidDefaults.bosses.notInSeason", {
                season: season.season,
                pairs: missing
                  .map((pick) =>
                    t("guildPerformance:summary.pick", {
                      boss: display.name(pick.bossId),
                      rarity: t(`progression:rarities.${pick.difficulty}`, {
                        defaultValue: pick.difficulty,
                      }),
                    })
                  )
                  .join(", "),
              })}
            </p>
          ) : null}
        </>
      ) : (
        <Skeleton className="h-24 w-full" />
      )}
    </div>
  )
}

/** A switch to Custom starts from the loop's pairs that have hits, else from every pair with hits. */
function customSeed(season: {
  filter: { bosses: readonly GuildRaidBossPick[] }
  availableBosses: readonly GuildRaidBossPick[]
}): GuildRaidBossPick[] {
  const fought = season.filter.bosses.filter((pick) =>
    season.availableBosses.some(
      (pair) =>
        pair.bossId === pick.bossId && pair.difficulty === pick.difficulty
    )
  )
  return fought.length > 0
    ? fought
    : season.availableBosses.map(({ bossId, difficulty }) => ({
        bossId,
        difficulty,
      }))
}

/** Who changed the Raid settings last, and when; the Raid defaults and Tokens cards share it. */
export function LastChange({ settings }: { settings: GuildRaidSettings }) {
  const { t } = useTranslation()
  const locale = useDateLocale()
  if (!settings.updatedAt) {
    return (
      <p
        className="text-sm text-muted-foreground"
        data-testid="guild-raid-defaults-changed"
      >
        {t("guild.raidDefaults.notChanged")}
      </p>
    )
  }
  const time = dateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(settings.updatedAt))
  return (
    <p
      className="text-sm text-muted-foreground"
      data-testid="guild-raid-defaults-changed"
    >
      {t("guild.raidDefaults.lastChanged", {
        name: settings.updatedBy?.label ?? t("guild.raidDefaults.someone"),
        time,
      })}
    </p>
  )
}
