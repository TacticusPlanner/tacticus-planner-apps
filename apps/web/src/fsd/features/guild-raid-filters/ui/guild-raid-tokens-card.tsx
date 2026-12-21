import { useId } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Label } from "@workspace/ui/components/label"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Switch } from "@workspace/ui/components/switch"

import { guildRaidPerformanceQueries } from "@/entities/guild-raid/performance"
import {
  DEFAULT_TOKEN_DAYS,
  fitTokenBands,
  guildRaidSettingsQueries,
  tokensPerSeason,
  useSaveGuildRaidSettings,
} from "@/entities/guild-raid/setting"
import type {
  GuildRaidSettings,
  GuildRaidTokens,
} from "@/entities/guild-raid/setting"
import { NumberStepper, SegmentedControl } from "@/shared/ui"

import { LastChange } from "./guild-raid-defaults-card"

const PER_SEASON = { min: 1, max: 100 }
const PER_DAY = { min: 1, max: 10 }

/**
 * Guild Settings › Tokens (spec: guild-raid-settings), for confirmed Leaders and Co-Leaders: the tokens a season
 * holds, the colour bands and whether players may set their own. Each field saves as it changes through the Raid
 * settings save, with the bands pulled into range first.
 */
export function GuildRaidTokensCard() {
  const { t } = useTranslation()
  const settingsQuery = useQuery(guildRaidSettingsQueries.settings())
  const queryClient = useQueryClient()
  const form = useSaveGuildRaidSettings({
    // Tokens' per-season totals come from the API: a new count or mode needs a fresh read.
    onStored: (stored, before) => {
      const { mode, perSeason, perDay } = stored.tokens
      if (
        before === null ||
        before.tokens.mode !== mode ||
        before.tokens.perSeason !== perSeason ||
        before.tokens.perDay !== perDay
      ) {
        void queryClient.invalidateQueries({
          queryKey: guildRaidPerformanceQueries.tokens().queryKey,
        })
      }
    },
  })
  // The newest stored season's days of tokens, 14 until one is stored. Null when the catalog can't place it: the
  // API then counts `perSeason`, and so must the bands' maximum.
  const newest = useQuery(
    guildRaidPerformanceQueries.tokens()
  ).data?.seasons.at(-1)
  const tokenDays = newest ? newest.tokenDays : DEFAULT_TOKEN_DAYS
  const settings = settingsQuery.data

  return (
    <Card data-testid="guild-raid-tokens">
      <CardHeader>
        <CardTitle>{t("guild.tokensSettings.title")}</CardTitle>
        <CardDescription>
          {t("guild.tokensSettings.description")}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {settings ? (
          <TokensFields
            change={(update) =>
              form.change((current) => ({
                ...current,
                tokens: fitTokenBands(update(current.tokens), tokenDays),
              }))
            }
            settings={settings}
            state={form.state}
            tokenDays={tokenDays}
          />
        ) : settingsQuery.isError ? (
          <div className="flex flex-wrap items-center gap-3" role="alert">
            <p className="text-sm text-destructive">
              {t("guild.tokensSettings.loadFailed")}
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
            data-testid="guild-raid-tokens-loading"
          >
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function TokensFields({
  settings,
  tokenDays,
  change,
  state,
}: {
  settings: GuildRaidSettings
  tokenDays: number | null
  change: (update: (tokens: GuildRaidTokens) => GuildRaidTokens) => void
  state: ReturnType<typeof useSaveGuildRaidSettings>["state"]
}) {
  const { t } = useTranslation()
  const personalId = useId()
  const tokens = settings.tokens
  const max = tokensPerSeason(tokens, tokenDays)
  const stepperLabels = (label: string) => ({
    value: label,
    decrease: t("guild.tokensSettings.decrease"),
    increase: t("guild.tokensSettings.increase"),
  })
  const field = (label: string, control: ReactNode, testId: string) => (
    <span className="flex items-center gap-2 text-sm" data-testid={testId}>
      <span className="text-muted-foreground">{label}</span>
      {control}
    </span>
  )

  return (
    <>
      <section
        className="flex flex-col gap-3"
        data-testid="guild-raid-tokens-per-season"
      >
        <h3 className="text-sm font-medium">
          {t("guild.tokensSettings.perSeason.title")}
        </h3>
        <SegmentedControl<GuildRaidTokens["mode"]>
          label={t("guild.tokensSettings.perSeason.title")}
          onValueChange={(mode) => change((current) => ({ ...current, mode }))}
          options={[
            {
              value: "Fixed",
              label: t("guild.tokensSettings.perSeason.fixed"),
            },
            {
              value: "PerDay",
              label: t("guild.tokensSettings.perSeason.fromLength"),
            },
          ]}
          testId="guild-raid-tokens-mode"
          value={tokens.mode}
        />
        {tokens.mode === "Fixed"
          ? field(
              t("guild.tokensSettings.perSeason.count"),
              <NumberStepper
                labels={stepperLabels(
                  t("guild.tokensSettings.perSeason.count")
                )}
                max={PER_SEASON.max}
                min={PER_SEASON.min}
                onChange={(perSeason) =>
                  change((current) => ({
                    ...current,
                    perSeason: perSeason ?? PER_SEASON.min,
                  }))
                }
                value={tokens.perSeason}
              />,
              "guild-raid-tokens-fixed"
            )
          : field(
              t("guild.tokensSettings.perSeason.perDay"),
              <NumberStepper
                labels={stepperLabels(
                  t("guild.tokensSettings.perSeason.perDay")
                )}
                max={PER_DAY.max}
                min={PER_DAY.min}
                onChange={(perDay) =>
                  change((current) => ({
                    ...current,
                    perDay: perDay ?? PER_DAY.min,
                  }))
                }
                value={tokens.perDay}
              />,
              "guild-raid-tokens-per-day"
            )}
        {tokens.mode === "PerDay" ? (
          <div className="flex flex-col gap-1 text-sm">
            <p data-testid="guild-raid-tokens-result">
              {tokenDays === null
                ? t("guild.tokensSettings.perSeason.resultNoDays", {
                    tokens: max,
                  })
                : t("guild.tokensSettings.perSeason.result", {
                    tokens: max,
                    days: tokenDays,
                  })}
            </p>
            <p className="text-muted-foreground">
              {t("guild.tokensSettings.perSeason.hint")}
            </p>
          </div>
        ) : null}
      </section>

      <section
        className="flex flex-col gap-3"
        data-testid="guild-raid-tokens-bands"
      >
        <h3 className="text-sm font-medium">
          {t("guild.tokensSettings.bands.title")}
        </h3>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {field(
            t("guild.tokensSettings.bands.fullSpendAt"),
            <NumberStepper
              labels={stepperLabels(
                t("guild.tokensSettings.bands.fullSpendAt")
              )}
              max={max}
              min={0}
              onChange={(fullSpendAt) =>
                change((current) => ({
                  ...current,
                  fullSpendAt: fullSpendAt ?? 0,
                }))
              }
              value={tokens.fullSpendAt}
            />,
            "guild-raid-tokens-full-spend"
          )}
          {field(
            t("guild.tokensSettings.bands.warnBelow"),
            <NumberStepper
              labels={stepperLabels(t("guild.tokensSettings.bands.warnBelow"))}
              max={tokens.fullSpendAt}
              min={0}
              onChange={(warnBelow) =>
                change((current) => ({ ...current, warnBelow: warnBelow ?? 0 }))
              }
              value={tokens.warnBelow}
            />,
            "guild-raid-tokens-warn-below"
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {t("guild.tokensSettings.bands.hint")}
        </p>
      </section>

      <section
        className="flex items-start justify-between gap-4"
        data-testid="guild-raid-tokens-personal"
      >
        <div className="flex flex-col gap-1">
          <Label className="text-sm font-medium" htmlFor={personalId}>
            {t("guild.tokensSettings.personal.title")}
          </Label>
          <p className="text-sm text-muted-foreground">
            {t("guild.tokensSettings.personal.hint")}
          </p>
        </div>
        <Switch
          checked={tokens.allowPersonalBands}
          id={personalId}
          onCheckedChange={(allowPersonalBands) =>
            change((current) => ({ ...current, allowPersonalBands }))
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
