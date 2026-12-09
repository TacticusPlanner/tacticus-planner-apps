# home-legendary-event-widget Specification

## Purpose

Gives players V1's Home Legendary Event widget in V2, in V1's layout: one card on Home for the live Legendary Event (else the next one) with its run and dates, and, from the last sync, the event unit's shards toward its next star and each lane's cleared objectives, before a run as well as during it. The card has no plan action. Legendary Events show only here on Home, not in Right now or Upcoming events (`home-events-widget`).

## Requirements

### Requirement: Home has a Legendary Event card

Home SHALL render a "Legendary Event" card (localized) whose header links "All events" to the Legendary Events hub, `/legendary-events`. The "All events" link SHALL be vertically centred on the card title and its text aligned with the card content's right edge, on touch screens too (shared with the other Home cards' header links). At or above 1024px it SHALL sit at the top of the row's third column, above Upcoming events; below 1024px it SHALL stack between Daily Raids and Upcoming events (layout per `home-events-widget`).

#### Scenario: Card and hub link

- **WHEN** a signed-in user opens `/home`
- **THEN** the Legendary Event card shows, titled "Legendary Event", with "All events" linking to `/legendary-events`

### Requirement: The card shows the live event, else the next one

The card SHALL show the event whose run is live (catalog `lres`, lifecycle per `legendary-events-hub`; the earliest run start when several are), else the event whose next run starts soonest. Archived events and events with no announced run date SHALL never be shown. As in V1, its header row SHALL show the featured hero's portrait and name with the run as "(N/3)" ("Event N of 3" to screen readers) and the shared Live badge beside it while live, and under the name "Starts <month day> · in …" for an upcoming event, or "Ends <month day> · … left" for a live one (local date, short countdown such as "3d 10h"). The header row SHALL be a bordered tile with a chevron, like Upcoming events' rows, linking to `/legendary-events/:eventId`, so it reads as the way into the event. The run is the run in progress, else the next run (run resolution per `legendary-event-run-resolution`), and is left out when the schedule can't place it. The card SHALL NOT offer a plan action or a link to a project targeting the event.

#### Scenario: Between runs

- **GIVEN** Lysander's run 1 started 2026-11-29 and run 2 starts 2026-12-13T00:00Z
- **WHEN** Home renders at 2026-12-09T12:00Z
- **THEN** the card shows Lysander "(2/3)" with "Starts December 13" and "in 3d 12h", and no "Plan this event" or project link

#### Scenario: Live event wins

- **GIVEN** Farsight's run is live and Uthar's next run starts tomorrow
- **WHEN** Home renders
- **THEN** the card shows Farsight, marked Live with "Ends <date>" and "… left"

#### Scenario: Nothing announced

- **GIVEN** every Legendary Event is archived or has no announced run date
- **WHEN** Home renders
- **THEN** the card says no Legendary Event is announced yet, and still links to the hub

### Requirement: The card shows synced progress before and during a run

Under its header the card SHALL show, from the account's synced `lre-progress` entry for the event:

- the event unit's shards toward its next ascension step, as a bar with "To" and the step as its rarity and star icons (the shared compact progression, e.g. Legendary 4★), and "<shards> / <step size>" with the shard icon (the step and the shards counted as the event page's Reward outlook counts them: `nextAscensionStep` over the synced `currentShards`, none without an entry, from the unit's next step, a roster that failed or never synced counting the unit as not owned); "Fully ascended" once every step is reached; nothing while the roster loads or without the event's reward ladder;
- one row per lane, whether or not a run is live, starting with a dot in the lane's colour (Alpha blue, Beta gold, Gamma red, as V1) and the lane's name. While a run is live the row SHALL show, for each objective in catalog order, its icon, "cleared/battles" and a bar (the same counts as the event page's lane summary), the objective's name and count in a tooltip and to screen readers. Before a run it SHALL show only the lane's points earned of its maximum as a bar, the percentage and the fully cleared battles ("N/18 cleared"), the points to screen readers. Without an entry every count is zero.

Every progress bar on the card SHALL use one colour, the Legendary Event accent; only the lane dots carry the lane colours.

When the progress read fails the card SHALL say synced data is unavailable and show neither shards nor lanes.

Assumptions:

- Lane progress, points and shards carry over between runs, so the lanes show the same counts before a run starts as at the end of the previous one.

#### Scenario: Shards toward the next star

- **GIVEN** Lysander is owned at 4 stars (next step 5 stars, 180 shards) and the sync holds 150 event shards
- **WHEN** the card renders
- **THEN** it shows "To" with the Legendary rarity icon and 5★, and "150 / 180" with the shard icon, with the bar at 83%

#### Scenario: Lanes before a run

- **GIVEN** Lysander's run 2 starts in 4 days and the sync has Alpha at 4,000 of 9,000 points with 3 battles fully cleared
- **WHEN** the card renders
- **THEN** it shows Alpha, Beta and Gamma rows, Alpha's with a bar at 44%, "44%" and "3/18 cleared", and no objective icons

#### Scenario: Lanes during a run

- **GIVEN** Lysander's run 2 is live and the sync has Alpha's Eviscerate cleared in battles 5 and 6 only
- **WHEN** the card renders
- **THEN** Alpha's row shows each objective, and Eviscerate shows "2/18"

#### Scenario: Phone width

- **WHEN** during a run a lane's objectives have less than 18rem beside its name (a phone)
- **THEN** each objective's count sits under its icon, so the lane's name and its five objectives fit one line

### Requirement: Distinct loading and error states

The card SHALL show skeletons in the shape of its header and summary while the catalog or the progress read is pending, and an error message when the catalog read fails.

#### Scenario: Loading

- **WHEN** the catalog read has not resolved
- **THEN** the card shows its loading skeletons

### Requirement: The card has a Home tour step

The Home page tour SHALL include a step targeting the Legendary Event card, on desktop and mobile, with localized title and content, after Daily Raids and before Upcoming events.

#### Scenario: Tour step

- **WHEN** the Home tour runs
- **THEN** a step after Daily Raids highlights the Legendary Event card
