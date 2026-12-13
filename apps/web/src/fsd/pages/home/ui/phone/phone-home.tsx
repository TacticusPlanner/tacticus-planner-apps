import type { HomeEventsState } from "../../model/use-home-events"
import { useHomeGuildCard } from "../../model/use-home-guild"
import { EventsCalendar } from "../events-calendar/events-calendar"
import { RightNowTokenChips } from "./right-now-token-chips"
import { HomeEventsCarousel } from "./home-events-carousel"
import { HomeGuildCard } from "./home-guild-card"
import { HomeLegendaryEventCard } from "./home-legendary-event-card"
import { HomeNotices } from "./home-notices"
import { HomeQuickLinks } from "./home-quick-links"
import { HomeSearchField } from "./home-search-field"

/**
 * Home on a phone: search and quick links first, then one notice at a time, the token chips, the
 * events, the guild, the Legendary Event, and the calendar. Daily raids and projects are a tap away
 * on the bar's Dailies and Plan, so their cards are desktop-only.
 */
export function PhoneHome({ events }: { events: HomeEventsState }) {
  const guild = useHomeGuildCard(events)
  return (
    <>
      <div className="flex flex-col gap-4">
        <HomeSearchField />
        <HomeQuickLinks />
      </div>
      <HomeNotices />
      <RightNowTokenChips />
      <HomeEventsCarousel events={events} />
      {guild ? <HomeGuildCard card={guild} /> : null}
      <HomeLegendaryEventCard />
      <EventsCalendar />
    </>
  )
}
