import { characterIcon, gameMenuIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"

/** A quick link's picture: the game's art for the page, else the page's lucide glyph by name. */
type QuickLinkPicture =
  | { kind: "art"; src: string; round?: boolean }
  | { kind: "glyph"; glyph: "projects" | "schedule" | "settings" | "history" }

export interface QuickLink {
  path: string
  /** i18n key (common, or `library:` for Library pages). */
  labelKey:
    | "myGame.tabs.collection"
    | "myGame.tabs.campaign-events"
    | "myGame.tabs.teams"
    | "goals.tabs.projects"
    | "goals.tabs.insights"
    | "goals.tabs.schedule"
    | "guild.tabs.members"
    | "guild.tabs.settings"
    | "home.phone.links.warHistory"
    | "library:collections.characters.label"
    | "library:collections.shops.label"
    | "library:collections.raidBosses.label"
  picture: QuickLinkPicture
}

export interface QuickLinkGroup {
  id: "myGame" | "plan" | "guild" | "library"
  labelKey: "nav.myGame" | "nav.goals" | "nav.guild" | "library:section.label"
  links: readonly QuickLink[]
}

/**
 * The phone Home's quick links: the three pages phones open most in each Menu section, in Menu
 * order (PostHog, phone users over 30 days, Nov-Dec 2026). Pages the bottom bar or a Home card
 * already reach are left out, and so are the Dailies and Legendary Events sections (bar slots).
 * Teams takes Onslaught's place in My Game (more Menu picks). A fixed list, by decision.
 */
export const HOME_QUICK_LINK_GROUPS: readonly QuickLinkGroup[] = [
  {
    id: "myGame",
    labelKey: "nav.myGame",
    links: [
      {
        path: "/my-game/collection",
        labelKey: "myGame.tabs.collection",
        picture: { kind: "art", src: gameMenuIcon("heroes") },
      },
      {
        path: "/my-game/campaign-events",
        labelKey: "myGame.tabs.campaign-events",
        picture: { kind: "art", src: gameMenuIcon("campaignEvent") },
      },
      {
        path: "/my-game/teams",
        labelKey: "myGame.tabs.teams",
        picture: { kind: "art", src: gameMenuIcon("guildWar") },
      },
    ],
  },
  {
    id: "plan",
    labelKey: "nav.goals",
    links: [
      {
        path: "/plan/projects",
        labelKey: "goals.tabs.projects",
        picture: { kind: "glyph", glyph: "projects" },
      },
      {
        path: "/plan/insights",
        labelKey: "goals.tabs.insights",
        picture: { kind: "art", src: gameMenuIcon("forge") },
      },
      {
        path: "/plan/schedule",
        labelKey: "goals.tabs.schedule",
        picture: { kind: "glyph", glyph: "schedule" },
      },
    ],
  },
  {
    id: "guild",
    labelKey: "nav.guild",
    links: [
      {
        path: "/guild/members",
        labelKey: "guild.tabs.members",
        picture: { kind: "art", src: gameMenuIcon("guild") },
      },
      {
        path: "/guild/settings",
        labelKey: "guild.tabs.settings",
        picture: { kind: "glyph", glyph: "settings" },
      },
      {
        path: "/guild/war/history",
        labelKey: "home.phone.links.warHistory",
        picture: { kind: "glyph", glyph: "history" },
      },
    ],
  },
  {
    id: "library",
    labelKey: "library:section.label",
    links: [
      {
        // A hero portrait, so it doesn't repeat Collection's art.
        path: "/library/characters",
        labelKey: "library:collections.characters.label",
        picture: {
          kind: "art",
          src:
            characterIcon("astraYarrick" as UnitId) ?? gameMenuIcon("heroes"),
          round: true,
        },
      },
      {
        path: "/library/shops",
        labelKey: "library:collections.shops.label",
        picture: { kind: "art", src: gameMenuIcon("shop") },
      },
      {
        path: "/library/raid-bosses",
        labelKey: "library:collections.raidBosses.label",
        picture: { kind: "art", src: gameMenuIcon("guildRaid") },
      },
    ],
  },
]

/** Each group's first tile's place in the whole list. */
const GROUP_OFFSETS = HOME_QUICK_LINK_GROUPS.map((_, index) =>
  HOME_QUICK_LINK_GROUPS.slice(0, index).reduce(
    (sum, group) => sum + group.links.length,
    0
  )
)

/** A tile's 0-based place across all groups, for the tap event's `position`. */
export function quickLinkPosition(
  groupIndex: number,
  linkIndex: number
): number {
  return (GROUP_OFFSETS[groupIndex] ?? 0) + linkIndex
}
