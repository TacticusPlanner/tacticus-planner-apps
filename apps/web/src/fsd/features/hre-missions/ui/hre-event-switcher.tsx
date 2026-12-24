import { useTranslation } from "react-i18next"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"

import { dateTimeFormat, formatShortDate, useDateLocale } from "@/shared/lib"
import { EntityIcon, EventIcon, EventInstanceSwitcher } from "@/shared/ui"

import type { HreInstance } from "@/entities/hre-mission"
import type { HreFeaturedHero } from "../model/use-hre-instance"

/** "Dec 27 – Jan 10, 2027": an event lasts two weeks, so a year (when it isn't the current one) is
 *  named once, at the end. */
function eventDates(
  entry: { startUtc: string; endUtc: string },
  locale: string
): string {
  const start = dateTimeFormat(locale, { month: "short", day: "numeric" })
  return `${start.format(Date.parse(entry.startUtc))} – ${formatShortDate(entry.endUtc, locale)}`
}

/**
 * Picks which Hero Release Event the HRE tab shows: the shared event switcher (a select grouped
 * Running / Upcoming / Past between Previous / Next buttons), each option the featured hero's icon,
 * localized name and the event's date range. A hero id that does not resolve shows the raw id. The
 * tab shows the dates only here, so on a narrow phone the name is cut (the header repeats it) and
 * the dates never are.
 */
export function HreEventSwitcher({
  instances,
  heroes,
  selectedKey,
  onSelect,
  className,
}: {
  instances: readonly HreInstance[]
  heroes: ReadonlyMap<string, HreFeaturedHero>
  selectedKey: string | null
  onSelect: (key: string) => void
  className?: string
}) {
  const { t } = useTranslation(["hre", "characters"])
  const dateLocale = useDateLocale()

  return (
    <EventInstanceSwitcher
      className={className}
      instances={instances}
      labels={{
        label: t("hre:switcher.label"),
        placeholder: t("hre:switcher.placeholder"),
        empty: t("hre:switcher.empty"),
        previous: t("hre:switcher.previous"),
        next: t("hre:switcher.next"),
        groups: {
          running: t("hre:switcher.groups.running"),
          upcoming: t("hre:switcher.groups.upcoming"),
          past: t("hre:switcher.groups.past"),
        },
      }}
      onSelect={onSelect}
      renderOption={(instance) => {
        const hero = instance.featuredCharacterId
          ? heroes.get(instance.featuredCharacterId)
          : undefined
        const name = hero
          ? t(`characters:${hero.id}`, { defaultValue: hero.name })
          : (instance.featuredCharacterId ?? t("hre:status.unknownHero"))
        return (
          <>
            {hero ? (
              <EntityIcon
                size="icon"
                alt=""
                className="shrink-0 rounded-full"
                src={characterIcon(hero.id as UnitId)}
              />
            ) : (
              <EventIcon
                size="icon"
                className="shrink-0"
                definitionId={instance.entry.definitionId}
                definitionType="NewCharacterEvent"
              />
            )}
            <span className="flex min-w-0">
              <span className="truncate">{name}</span>
              <span className="shrink-0 whitespace-pre">
                {` · ${eventDates(instance.entry, dateLocale)}`}
              </span>
            </span>
          </>
        )
      }}
      selectedKey={selectedKey}
      testIdPrefix="hre-event"
    />
  )
}
