import { useTranslation } from "react-i18next"
import {
  Outlet,
  useLocation,
  useNavigate,
  useOutletContext,
} from "react-router"
import { Tabs } from "@workspace/ui/components/tabs"

import { ReplaceGuildApiKeyCard } from "@/features/guild-access"
import { GuildPlayersCard } from "@/features/guild-players"
import {
  GuildRaidAccessCard,
  GuildRaidReadinessSwitch,
} from "@/features/guild-raid-access"
import { GuildRaidDefaultsCard } from "@/features/guild-raid-filters"
import { GuildRaidModifiersCard } from "@/features/guild-raid-modifiers"
import { useFeatureFlag } from "@/shared/feature-flags"
import { PageTabsList, PageTabsTrigger } from "@/shared/ui"

import type { GuildOutletContext } from "./guild-outlet-context"
import { useGuildTutorial } from "./guild.tutorial"

/** Guild Settings' categories, each its own route under `/guild/settings`. Tokens joins with Slice 6b. */
const GUILD_SETTINGS_CATEGORIES = ["general", "raid", "personal"] as const
type Category = (typeof GUILD_SETTINGS_CATEGORIES)[number]
/** The categories behind the GuildRaidPerformance flag; with it off, General is the only one and no tabs show. */
const RAID_CATEGORIES: ReadonlySet<Category> = new Set(["raid", "personal"])

/**
 * Route element for `/guild/settings`, rendered inside GuildRegisteredView's `<Outlet/>`: the category tabs
 * (General, Raid, Personal) over the active category's cards.
 */
export function GuildSettingsRoute() {
  const context = useOutletContext<GuildOutletContext>()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const raidShown = useFeatureFlag("GuildRaidPerformance")
  const categories = GUILD_SETTINGS_CATEGORIES.filter(
    (category) => raidShown || !RAID_CATEGORIES.has(category)
  )
  const active: Category =
    categories.find((category) =>
      pathname.startsWith(`/guild/settings/${category}`)
    ) ?? "general"

  return (
    <div className="flex flex-col gap-4" data-testid="guild-settings">
      {categories.length > 1 ? (
        <Tabs
          onValueChange={(next) => {
            if (next !== active) void navigate(`/guild/settings/${next}`)
          }}
          value={active}
        >
          <PageTabsList
            aria-label={t("guild.settingsTabs.label")}
            data-testid="guild-settings-tabs"
          >
            {categories.map((category) => (
              <PageTabsTrigger
                data-testid={`guild-settings-tab-${category}`}
                key={category}
                value={category}
              >
                {t(`guild.settingsTabs.${category}`)}
              </PageTabsTrigger>
            ))}
          </PageTabsList>
        </Tabs>
      ) : null}
      <Outlet context={context} />
    </div>
  )
}

/** General: the Players table for confirmed leaders, and the Guild API key. */
export function GuildSettingsGeneral() {
  const { guild, onGuildUpdated } = useOutletContext<GuildOutletContext>()
  useGuildTutorial("settingsGeneral")

  return (
    <div className="flex flex-col gap-4" data-testid="guild-settings-general">
      {guild.canManageMembers ? <GuildPlayersCard /> : null}
      <div data-testid="guild-settings-api-key">
        <ReplaceGuildApiKeyCard guild={guild} onReplaced={onGuildUpdated} />
      </div>
    </div>
  )
}

/** Raid: who sees which raid hits, and for confirmed leaders the Raid defaults and the season's modifiers. */
export function GuildSettingsRaid() {
  const { guild, onGuildUpdated } = useOutletContext<GuildOutletContext>()
  useGuildTutorial("settingsRaid")

  return (
    <div className="flex flex-col gap-4" data-testid="guild-settings-raid">
      <GuildRaidAccessCard guild={guild} onGuildUpdated={onGuildUpdated} />
      {guild.canManageMembers ? (
        <>
          <GuildRaidDefaultsCard />
          <GuildRaidModifiersCard />
        </>
      ) : null}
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
