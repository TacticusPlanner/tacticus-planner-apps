import { Link } from "react-router"
import { CalendarRange, Folders, History, Settings } from "lucide-react"
import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"

import { EntityIcon } from "@/shared/ui"

import { HOME_QUICK_LINK_GROUPS } from "../../model/quick-links"
import type { QuickLink, QuickLinkGroup } from "../../model/quick-links"
import { useHomeItemTap } from "../../model/use-home-analytics"
import { HomeCarousel } from "./home-carousel"

const GLYPHS = {
  projects: Folders,
  schedule: CalendarRange,
  settings: Settings,
  history: History,
} as const

/** One tint per Menu section, so the groups read apart without a divider. */
const GROUP_TINT: Record<QuickLinkGroup["id"], string> = {
  myGame: "bg-(--event-family-guild)/15",
  plan: "bg-(--chart-1)/20",
  guild: "bg-(--event-family-pvp)/15",
  library: "bg-(--event-family-heroes)/15",
}

/** Each group's first tile's place in the whole list, for the tap event's position. */
const GROUP_OFFSETS = HOME_QUICK_LINK_GROUPS.map((_, index) =>
  HOME_QUICK_LINK_GROUPS.slice(0, index).reduce(
    (sum, group) => sum + group.links.length,
    0
  )
)

/**
 * The phone Home's quick links: a carousel of tiles grouped by Menu section, each group under its
 * section's name. The list is fixed (see `HOME_QUICK_LINK_GROUPS`).
 */
export function HomeQuickLinks() {
  const { t } = useTranslation(["common", "library"])
  const tap = useHomeItemTap()

  return (
    <HomeCarousel
      carousel="quickLinks"
      className="gap-4"
      data-testid="home-quick-links"
      label={t("home.phone.quickLinks")}
    >
      {HOME_QUICK_LINK_GROUPS.map((group, groupIndex) => (
        <li
          className="flex shrink-0 snap-start flex-col gap-1.5"
          data-testid={`home-quick-links-${group.id}`}
          key={group.id}
        >
          <span
            className="text-xs font-medium text-muted-foreground"
            id={`home-quick-links-${group.id}`}
          >
            {t(group.labelKey)}
          </span>
          <ul
            aria-labelledby={`home-quick-links-${group.id}`}
            className="flex gap-2"
          >
            {group.links.map((link, linkIndex) => (
              <li key={link.path}>
                <QuickLinkTile
                  link={link}
                  onTap={() =>
                    tap(
                      "quickLink",
                      link.path,
                      (GROUP_OFFSETS[groupIndex] ?? 0) + linkIndex
                    )
                  }
                  tint={GROUP_TINT[group.id]}
                />
              </li>
            ))}
          </ul>
        </li>
      ))}
    </HomeCarousel>
  )
}

function QuickLinkTile({
  link,
  onTap,
  tint,
}: {
  link: QuickLink
  onTap: () => void
  tint: string
}) {
  const { t } = useTranslation(["common", "library"])
  const Glyph =
    link.picture.kind === "glyph" ? GLYPHS[link.picture.glyph] : undefined

  return (
    <Link
      className={cn(
        "flex min-h-23 w-18 flex-col items-center gap-1.5 rounded-2xl px-1 pt-3 pb-2 outline-hidden focus-visible:ring-2 focus-visible:ring-ring active:opacity-80",
        tint
      )}
      data-testid={`home-quick-link-${link.path}`}
      onClick={onTap}
      to={link.path}
    >
      {link.picture.kind === "art" ? (
        <EntityIcon
          alt=""
          className={cn("shrink-0", link.picture.round && "rounded-full")}
          size="icon-xl"
          src={link.picture.src}
        />
      ) : Glyph ? (
        <Glyph
          aria-hidden="true"
          className="size-icon-xl shrink-0 p-0.5"
          strokeWidth={1.75}
        />
      ) : null}
      <span className="text-center text-xs/tight font-semibold">
        {t(link.labelKey)}
      </span>
    </Link>
  )
}
