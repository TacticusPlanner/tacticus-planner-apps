import { useTranslation } from "react-i18next"
import {
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
  useOutletContext,
} from "react-router"
import { Tabs } from "@workspace/ui/components/tabs"

import { canConfirmWithKey } from "@/entities/guild"
import {
  ConfirmWithGuildKeyCard,
  ReplaceGuildApiKeyCard,
} from "@/features/guild-access"
import { GuildPlayersCard } from "@/features/guild-players"
import {
  GuildRaidAccessCard,
  GuildRaidReadinessSwitch,
} from "@/features/guild-raid-access"
import {
  GuildRaidDefaultsCard,
  GuildRaidTokensCard,
} from "@/features/guild-raid-filters"
import { IN_PAGE_NAVIGATION } from "@/shared/lib"
import { CountBadge, PageTabsList, PageTabsTrigger } from "@/shared/ui"

import type { GuildOutletContext } from "./guild-outlet-context"
import { useGuildTutorial } from "./guild.tutorial"

/** Guild Settings' categories, each its own route under `/guild/settings`. Tokens is for confirmed leaders only. */
const GUILD_SETTINGS_CATEGORIES = [
  "general",
  "raid",
  "tokens",
  "personal",
] as const
type Category = (typeof GUILD_SETTINGS_CATEGORIES)[number]

/**
 * Route element for `/guild/settings`, rendered inside GuildRegisteredView's `<Outlet/>`: the category tabs
 * (General, Raid, Tokens for confirmed leaders, Personal) over the active category's cards. General counts the claims waiting for a
 * confirmed leader.
 */
export function GuildSettingsRoute() {
  const context = useOutletContext<GuildOutletContext>()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const active: Category =
    GUILD_SETTINGS_CATEGORIES.find((category) =>
      pathname.startsWith(`/guild/settings/${category}`)
    ) ?? "general"

  return (
    <div className="flex flex-col gap-4" data-testid="guild-settings">
      <Tabs
        onValueChange={(next) => {
          if (next !== active)
            void navigate(`/guild/settings/${next}`, {
              state: IN_PAGE_NAVIGATION,
            })
        }}
        value={active}
      >
        <PageTabsList
          pageLevel
          aria-label={t("guild.settingsTabs.label")}
          data-testid="guild-settings-tabs"
        >
          {GUILD_SETTINGS_CATEGORIES.filter(
            (category) =>
              category !== "tokens" || context.guild.canManageMembers
          ).map((category) => (
            <PageTabsTrigger
              data-testid={`guild-settings-tab-${category}`}
              key={category}
              value={category}
            >
              {t(`guild.settingsTabs.${category}`)}
              {category === "general" && context.guild.canManageMembers ? (
                <CountBadge
                  count={context.guild.pendingClaimCount}
                  testId="guild-settings-pending-claims"
                />
              ) : null}
            </PageTabsTrigger>
          ))}
        </PageTabsList>
      </Tabs>
      <Outlet context={context} />
    </div>
  )
}

/**
 * General: confirming a waiting Leader or Co-Leader with a key, the Players table for confirmed leaders, and the
 * Guild API key.
 */
export function GuildSettingsGeneral() {
  const { guild, onGuildUpdated } = useOutletContext<GuildOutletContext>()
  useGuildTutorial("settingsGeneral")

  return (
    <div className="flex flex-col gap-4" data-testid="guild-settings-general">
      {canConfirmWithKey(guild) ? (
        <ConfirmWithGuildKeyCard onConfirmed={onGuildUpdated} />
      ) : null}
      {guild.canManageMembers ? <GuildPlayersCard /> : null}
      <div data-testid="guild-settings-api-key">
        <ReplaceGuildApiKeyCard guild={guild} onReplaced={onGuildUpdated} />
      </div>
    </div>
  )
}

/** Raid: who sees which raid hits, and for confirmed leaders the Raid defaults. */
export function GuildSettingsRaid() {
  const { guild, onGuildUpdated } = useOutletContext<GuildOutletContext>()
  useGuildTutorial("settingsRaid")

  return (
    <div className="flex flex-col gap-4" data-testid="guild-settings-raid">
      <GuildRaidAccessCard guild={guild} onGuildUpdated={onGuildUpdated} />
      {guild.canManageMembers ? <GuildRaidDefaultsCard /> : null}
    </div>
  )
}

/** Tokens: the guild's tokens per season and colour bands, for confirmed leaders; anyone else opens General. */
export function GuildSettingsTokens() {
  const { guild } = useOutletContext<GuildOutletContext>()
  useGuildTutorial("settingsTokens")

  if (!guild.canManageMembers) {
    return <Navigate replace to="/guild/settings/general" />
  }
  return (
    <div className="flex flex-col gap-4" data-testid="guild-settings-tokens">
      <GuildRaidTokensCard />
    </div>
  )
}

/** Personal: the caller's own choices, such as sharing their raid readiness. */
export function GuildSettingsPersonal() {
  useGuildTutorial("settingsPersonal")

  return (
    <div className="flex flex-col gap-4" data-testid="guild-settings-personal">
      <GuildRaidReadinessSwitch />
    </div>
  )
}
