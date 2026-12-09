## Purpose

Defines Home's event cards: the live half of the "Right now" card and the "Upcoming events" card, which Home Screen Events and Legendary Events each lists, the pinned Legendary Event and its plan action, the game art on rows, per-row navigation, distinct loading, error and empty states, and their Home tour steps.

## Requirements

### Requirement: Home renders Right now and Upcoming events cards

The authenticated home page SHALL render, as its first card, a "Right now" card (localized) holding Token Availability and the live events, and a separate "Upcoming events" card (localized) for events that have not started. Both are distinct from, and do not replace, the "Events calendar". The page SHALL use the shared page container, so it has the same padding and maximum width as every other page. At or above the 1024px (`lg`) breakpoint Daily Raids, Your Projects and Upcoming events SHALL share one row of three equal columns, in that order. Below 1024px the cards SHALL stack in the order Right now, Daily Raids, Upcoming events, Your Projects, Events calendar.

#### Scenario: Desktop layout

- **WHEN** a signed-in user opens `/home` at or above 1024px
- **THEN** Right now spans the full width first, then Daily Raids, Your Projects and Upcoming events share one row, then the calendar

#### Scenario: Mobile layout

- **WHEN** a signed-in user opens `/home` below 1024px
- **THEN** Right now, Daily Raids, Upcoming events, Your Projects and the calendar render full width in that order

#### Scenario: Calendar is not the same card

- **WHEN** the home page renders
- **THEN** Right now, Upcoming events and the Events calendar are present and separately titled

### Requirement: Right now shows the live events

Right now SHALL show each live event as a tile with a visible "Live" label (the shared green Live badge, text and not colour alone, the same badge the navigation shows, without its pulse) and an "ends in …" countdown (except a Campaign Event whose calendar window is projected rather than confirmed: its end is the catalog's best guess, so the tile reads "End time not confirmed" instead, as Today's campaign event line does), ordered by soonest end, then earliest start, then kind (Legendary Event, Campaign Event, Incursion, Home Screen Event, Quest, Hero Release Event, event shop), then key, so events that start and end together sit side by side and the one about to expire leads. A live Legendary Event tile SHALL show the featured hero's portrait and, when the synced entry exists, its run ("Event N of 3") and points. A live Home Screen Event tile SHALL show the theme's game banner as a darkened backdrop when the datamine has one, and its medallion otherwise. An event shop is live from its `startUtc` for `dayCount` days; a shop with no start date is never live. When nothing is live, Right now SHALL say so in place of the tiles. Activity is decided by UTC instants (start inclusive, end exclusive).

#### Scenario: Two live events

- **GIVEN** Machine Hunt is live (ends 2026-10-05T08:00Z) and Lysander's run is live with run 2 and 3,410 synced points
- **WHEN** Home renders at 2026-10-03T12:00Z
- **THEN** Right now shows a Machine Hunt tile and a Lysander tile, both marked Live with "ends in …", the Lysander tile with his portrait, "Event 2 of 3" and "3,410 points"

#### Scenario: Projected Campaign Event end

- **GIVEN** the calendar's live Campaign Event window is projected (not confirmed)
- **WHEN** Home renders
- **THEN** its Right now tile reads "End time not confirmed" with no "ends in …" countdown
- **AND** once the window is confirmed the tile shows its "ends in …" countdown

#### Scenario: Soonest end leads

- **GIVEN** a Quest ends 2026-11-26T08:00Z, a Home Screen Event and a Campaign Event both run 2026-11-22T08:00Z to 2026-11-29T08:00Z, and Lysander's run ends 2026-12-01T00:00Z
- **WHEN** Home renders at 2026-11-24T12:00Z
- **THEN** Right now shows the Quest, the Campaign Event, the Home Screen Event, then Lysander

#### Scenario: Overlapping Home Screen Events

- **GIVEN** Blood Tithe and a Faction Boost both run 2026-11-22T08:00Z to 2026-11-29T08:00Z
- **WHEN** Home renders at 2026-11-24T12:00Z
- **THEN** Right now shows a tile for each

#### Scenario: Hero Release Event and event shop

- **GIVEN** the Daras Hero Release Event runs from 2026-11-22 and the Skull Harvest shop from 2026-11-23
- **WHEN** Home renders at 2026-11-24T12:00Z
- **THEN** Right now shows "New Character Event: Daras" and "Skull Harvest" tiles, both Live

#### Scenario: Live Legendary Event without a synced entry

- **GIVEN** Lysander's run is live and the player has no synced entry for it
- **WHEN** Home renders
- **THEN** the Lysander tile shows no run or points

#### Scenario: Nothing live

- **GIVEN** no event is live
- **WHEN** Home renders
- **THEN** Right now shows a "nothing live" note beside the tokens

### Requirement: Upcoming events lists the next few, the Legendary Event always among them

Upcoming events SHALL show the next occurrence of each kind that has not started: the Home Screen Events that start first (several when they start together; same selection as the HSE tab), the next Legendary Event with a known start (catalog `lres`, lifecycle per `legendary-events-hub`), the Campaign Event, Incursion, Quest, Hero Release Event and event shop, in ascending start order, each with its local start date and time and a "starts in …" countdown. The card SHALL show the first five rows on desktop and three on a phone (the Home card limit shared with Daily Raids and Your Projects) and a "Show N more" toggle for the rest; expanded, it SHALL also offer a "View calendar" button that scrolls Home's Events calendar into view; when no Legendary Event is live and the next one is not among the collapsed rows, it SHALL replace the last collapsed row, so a Legendary Event is always visible in Right now or Upcoming events. A kind's next occurrence SHALL be listed even while another of the same kind runs. The event shop row SHALL be the next dated shop, else the first shop with no start date, which reads "Start date TBA" without a countdown and sorts last. Ordering uses UTC instants; the device timezone only affects the displayed start text, and rows and countdowns use the same instant. The countdowns in Right now, Upcoming events and the calendar's Ongoing list SHALL keep the hours from a day out ("3 days 12 hr", whole days and hours, zero hours dropped), and use hours and minutes under a day.

Assumptions:

- Local time is the device timezone; event windows stay UTC.

#### Scenario: Live events are not repeated

- **GIVEN** Machine Hunt and Lysander are live, Training Rush starts 2026-10-09T08:00Z and Uthar starts 2026-10-11T00:00Z
- **WHEN** Home renders at 2026-10-03T12:00Z
- **THEN** Upcoming events lists Training Rush ("starts in 5 days 20 hr") then Uthar, and neither Machine Hunt nor Lysander

#### Scenario: One row per kind

- **GIVEN** Squig Smash starts 2026-11-18, a Campaign Event 2026-11-19, the Daras Hero Release Event 2026-11-22, Blood Tithe 2026-11-22T08:00Z, the Skull Harvest shop 2026-11-23, a Quest 2026-11-25, an Incursion 2026-12-07 and Lysander 2026-12-13
- **WHEN** Home renders at 2026-11-15 on a phone
- **THEN** Upcoming events lists Squig Smash, the Campaign Event and the next Legendary Event, with "Show 4 more" revealing the Hero Release Event, Skull Harvest, the Quest and the Incursion, and never Blood Tithe (a later Home Screen Event)

#### Scenario: Legendary Event pinned to the last collapsed row

- **GIVEN** nothing is live, a Home Screen Event starts 2026-10-04, a Campaign Event 2026-10-06, a Quest 2026-10-08, an Incursion 2026-10-10, and Uthar starts 2026-10-11
- **WHEN** Home renders on a phone
- **THEN** the collapsed card lists the Home Screen Event, the Campaign Event, then Uthar, and "Show 2 more" reveals the Quest and the Incursion

#### Scenario: Five on desktop, three on a phone

- **GIVEN** a live Legendary Event and six upcoming rows of other kinds
- **WHEN** Home renders on desktop, and again on a phone
- **THEN** the collapsed card lists the five earliest rows and "Show 1 more" on desktop, and the three earliest and "Show 3 more" on a phone

#### Scenario: Show more

- **GIVEN** five upcoming rows on a phone
- **WHEN** the user activates "Show 2 more"
- **THEN** all five rows show in start order, the toggle reads "Show less", and a "View calendar" button appears that scrolls the Events calendar into view

#### Scenario: Shop with no start date

- **GIVEN** no dated shop is coming and the `december-2026` shop has no start date
- **WHEN** Home renders
- **THEN** Upcoming events lists it last (behind "Show more" when there are more rows than the card limit) with "Start date TBA" and no countdown, and Right now does not

#### Scenario: Timezone changes display only

- **GIVEN** an event starts at 2026-10-09T08:00:00Z
- **WHEN** Home renders with the device in `Pacific/Honolulu` and again in `UTC`
- **THEN** the displayed local start differs by the offset, while which rows are shown is identical

### Requirement: Legendary Event rows carry a plan action

Every Legendary Event tile in Right now and row in Upcoming events SHALL carry a plan action beside, not inside, its row link: when exactly one active project targets that event, an "Open project" link to `/plan/goals?project=<id>`; when several do, a menu labelled with their count listing each project as a link to `/plan/goals?project=<id>`; otherwise (no project, signed out, or the projects read failed), a "Plan this event" link to the event's plan wizard, `/legendary-events/:eventId/plan/edit`. While projects load, the action SHALL show a placeholder.

#### Scenario: No project targets the event

- **GIVEN** Uthar is upcoming and no project targets it
- **WHEN** Home renders
- **THEN** Uthar's row shows "Plan this event" linking to `/legendary-events/votanUthar/plan/edit`

#### Scenario: One project targets the event

- **GIVEN** project "Lysander push" (id `p1`) targets Lysander's event
- **WHEN** Home renders
- **THEN** the Lysander tile shows "Open project" linking to `/plan/goals?project=p1`

#### Scenario: Several projects target the event

- **GIVEN** projects "Uthar A" and "Uthar B" target Uthar's event
- **WHEN** the user opens Uthar's "2 projects" menu
- **THEN** it lists both, each linking to `/plan/goals?project=<id>`

### Requirement: Event rows use the game's art

Home Screen Event rows and tiles SHALL show the theme's game medallion from the datamine (Blood Tithe: `liveevents/ui_gamemodeicon_global_hse_blood_tithe`); a Faction Boost SHALL use that faction's medallion, or the faction icon when the datamine has none. A Hero Release Event SHALL show its featured hero's portrait (else the HRE icon), and an event shop the shop event icon. Countdowns SHALL show the game's timer icon. An event with no datamined art SHALL fall back to its event-type icon, never an empty slot. Images are decorative; the row text names the event.

#### Scenario: Known theme

- **WHEN** a Machine Hunt row renders
- **THEN** it shows `liveevents/ui_gamemodeicon_machinehunt`

#### Scenario: No art

- **WHEN** an Against the Tide row renders
- **THEN** it shows the Home Screen Event type icon

### Requirement: Distinct loading, error and empty states

Upcoming events SHALL show a distinct loading body while either read is pending, a distinct error body when both reads failed, and a distinct empty body when the reads succeeded but no event of either type is upcoming ("no events scheduled"), with inline links to `/dailies/hse` and `/legendary-events`. When exactly one source fails, the rows of the other source SHALL still render, with an inline "could not load <type>" note for the failed one. Right now SHALL show a loading placeholder for its events while either read is pending, and its "nothing live" note when both reads failed; read failures are reported only in Upcoming events.

#### Scenario: Loading

- **WHEN** the calendar read or the catalog read has not resolved
- **THEN** Upcoming events shows its loading body and Right now its events placeholder

#### Scenario: Read failure

- **WHEN** both the calendar read and the catalog read fail
- **THEN** Upcoming events shows its error body, Right now shows "nothing live", and Home still renders

#### Scenario: One source fails

- **GIVEN** the calendar read failed and the catalog read succeeded with Uthar upcoming
- **WHEN** Home renders
- **THEN** Uthar's row renders and an inline note says Home Screen Events could not be loaded

#### Scenario: Nothing scheduled

- **WHEN** both reads succeed and nothing is live or upcoming
- **THEN** Upcoming events shows the empty body with the two inline links

### Requirement: The card has a Home tour step

The Home page tour SHALL include a step targeting Right now (tokens and live events) and a step targeting Upcoming events (mentioning both event types and the plan action), on desktop and mobile, with localized title and content. The steps SHALL run in page order: Right now, Daily Raids, Upcoming events, Your Projects, calendar navigation, calendar.

#### Scenario: Tour covers the cards

- **WHEN** the Home tour runs on desktop or mobile
- **THEN** one step highlights Right now and a later step, after Daily Raids, highlights Upcoming events

### Requirement: Each row opens its own destination

Each event row and tile SHALL contain a link (activatable by click, tap and Enter, and openable in a new tab): a Home Screen Event navigates to `/dailies/hse?event=<instance key>` and a Hero Release Event to `/dailies/hre?event=<instance key>` (the tab's switcher key: the occurrence id, else `definitionId@startUtc`), so the tab opens on that very instance; a Legendary Event navigates to `/legendary-events/:eventId`; a running Quest to `/dailies/quest` and an upcoming one to `/dailies/quest?hero=<featured hero>`; an event shop to `/plan/event-shop/<shop id>`; a Guild War phase to `/guild/war/offense`. Neither card SHALL navigate as a whole, and the plan action is a separate control.

#### Scenario: HSE row opens the HSE tab

- **WHEN** the user activates the Machine Hunt tile
- **THEN** the app navigates to `/dailies/hse?event=<Machine Hunt's instance key>` and the HSE tab shows Machine Hunt

#### Scenario: Legendary Event row opens the event page

- **WHEN** the user activates the Lysander tile
- **THEN** the app navigates to `/legendary-events/astarLysander`

#### Scenario: Event shop row opens its shop

- **WHEN** the user activates the Skull Harvest row
- **THEN** the app navigates to `/plan/event-shop/november-2026`

#### Scenario: Keyboard activation

- **WHEN** a row link has focus and the user presses Enter
- **THEN** that row's navigation occurs

### Requirement: Guild War phases show on Home

Home SHALL split each calendar Guild War season into wars, each a preparation phase then a war phase, by the season definition's `warsPerSeason`, `preparationPhaseHours` and `activeFightingPhaseHours`, as the events calendar does. The first war's preparation SHALL open the definition's `firstWarPreparationBonusHours` earlier (48 hours in the game, so it runs 72 hours), and SHALL show as running even before the season's listed start. The running phase SHALL show in Right now and the next phase in Upcoming events, named "Guild War · War N · Preparation" or "Guild War · War N · War" with the Guild War event icon. Every Guild War phase SHALL open `/guild/war/offense`; a Guild War Defense page takes over preparation once it exists. Among live events that end and start together, a Guild War phase sorts after every other kind.

#### Scenario: War phase running

- **GIVEN** Guild War season 29 starts 2026-11-27T09:00Z with 6 wars of a 24-hour preparation and a 36-hour war phase
- **WHEN** Home renders at 2026-11-29T12:00Z
- **THEN** Right now shows "Guild War · War 1 · War", which opens Guild War Offense
- **AND** Upcoming events lists "Guild War · War 2 · Preparation" starting 2026-11-29T21:00Z, which also opens Guild War Offense

#### Scenario: First war's longer preparation

- **GIVEN** the same season, with a first-war preparation bonus of 48 hours
- **WHEN** Home renders at 2026-11-26T12:00Z, before the season's listed start
- **THEN** Right now shows "Guild War · War 1 · Preparation", running from 2026-11-25T09:00Z to 2026-11-28T09:00Z
- **AND** Upcoming events lists "Guild War · War 1 · War" starting 2026-11-28T09:00Z
