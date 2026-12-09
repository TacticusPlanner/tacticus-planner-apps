import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import { InstallAppCard } from "@/widgets/app-install"
import { PageContainer } from "@/widgets/page-container"
import { useAutoStartTourOnce } from "@/shared/tour"

import { useHomeEvents } from "../model/use-home-events"
import { useHomePageTutorial } from "./home-page.tutorial"
import { EventsCalendar } from "./events-calendar/events-calendar"
import { UpcomingEvents } from "./events/upcoming-events"
import { LegendaryEventWidget } from "./legendary-event/legendary-event-widget"
import { ProjectsWidget } from "./projects/projects-widget"
import { RaidsWidget } from "./raids/raids-widget"
import { RightNow } from "./right-now/right-now"
import { PromoCodeBanners } from "./promo-codes/promo-code-banners"
import { V2SurveyBanner } from "./survey/v2-survey-banner"
import { WhatsNewCard } from "./whats-new/whats-new-card"

export function HomePage() {
  useHomePageTutorial()
  // First visit on this device runs the navigation tour once. Lives here, not in TourProvider:
  // this route is behind ProtectedRoute, so it can't fire on the landing page or for a
  // signed-out visitor.
  useAutoStartTourOnce()
  // Read once: Right now shows the live events, Upcoming events what starts next. The Legendary
  // Event card reads its own.
  const events = useHomeEvents()
  // Phones only: on desktop, Install app lives in navigation search and the account menu.
  const isMobile = useIsMobile()

  // Mobile stacks in source order (Right now, Daily Raids, Legendary Event, Upcoming, Projects,
  // Calendar); from lg the middle row puts Raids, Projects and a third column side by side, in that
  // order, the third column holding the Legendary Event card above Upcoming events.
  return (
    <PageContainer data-testid="home-page">
      <V2SurveyBanner />
      <WhatsNewCard />
      <PromoCodeBanners />
      {isMobile ? <InstallAppCard /> : null}
      <RightNow events={events} />
      <div
        className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3"
        data-testid="home-widgets-row"
        id="home-widgets"
      >
        <div className="min-w-0 lg:order-1">
          <RaidsWidget />
        </div>
        <div
          className="flex min-w-0 flex-col gap-4 lg:order-3"
          data-testid="home-events-column"
        >
          <LegendaryEventWidget />
          <UpcomingEvents events={events} />
        </div>
        <div className="min-w-0 lg:order-2">
          <ProjectsWidget />
        </div>
      </div>
      <EventsCalendar />
    </PageContainer>
  )
}
