# home-legendary-event-widget Specification

## Purpose

Gives players V1's Home Legendary Event widget in V2: one card on Home for the live Legendary Event (else the next one) with its run, dates and plan action, and, from the last sync, the run's tokens and points, the event unit's shards toward its next star and each lane's cleared objectives. Legendary Events show only here on Home, not in Right now or Upcoming events (`home-events-widget`).

## Requirements

### Requirement: Home has a Legendary Event card

Home SHALL render a "Legendary Event" card (localized) whose header links "All events" to the Legendary Events hub, `/legendary-events`. At or above 1024px it SHALL sit at the top of the row's third column, above Upcoming events; below 1024px it SHALL stack between Daily Raids and Upcoming events (layout per `home-events-widget`).

#### Scenario: Card and hub link

- **WHEN** a signed-in user opens `/home`
- **THEN** the Legendary Event card shows, titled "Legendary Event", with "All events" linking to `/legendary-events`

### Requirement: The card shows the live event, else the next one

The card SHALL show the event whose run is live (catalog `lres`, lifecycle per `legendary-events-hub`; the earliest run start when several are), else the event whose next run starts soonest. Archived events and events with no announced run date SHALL never be shown. The event SHALL show as a tile with the featured hero's portrait and name, linking to `/legendary-events/:eventId`; under the name a live event SHALL show the shared Live badge, its run ("Event N of 3") and an "ends in …" countdown, and an upcoming event its run, its local start date and time and a "starts in …" countdown. The run is the run in progress, else the next run (run resolution per `legendary-event-run-resolution`), and is left out when the schedule can't place it. Beside the tile link, never inside it, SHALL sit the event's plan action: "Open project" when exactly one active project targets the event, a menu labelled with their count when several do, else "Plan this event" linking to `/legendary-events/:eventId/plan/edit?from=home`; a placeholder while projects load.

#### Scenario: Between runs

- **GIVEN** Lysander's run 1 started 2026-11-29 and run 2 starts 2026-12-13T00:00Z, and no project targets the event
- **WHEN** Home renders at 2026-12-09T12:00Z
- **THEN** the card shows Lysander with "Event 2 of 3", the start "Dec 13, 12:00 AM" (device time) and "starts in 3 days 12 hr", and "Plan this event" linking to `/legendary-events/astarLysander/plan/edit?from=home`

#### Scenario: Live event wins

- **GIVEN** Farsight's run is live and Uthar's next run starts tomorrow
- **WHEN** Home renders
- **THEN** the card shows Farsight, marked Live with "ends in …"

#### Scenario: Nothing announced

- **GIVEN** every Legendary Event is archived or has no announced run date
- **WHEN** Home renders
- **THEN** the card says no Legendary Event is announced yet, and still links to the hub

### Requirement: The card summarises the last sync

When the account's synced `lre-progress` has an entry for the event, the card SHALL show:

- the run's tokens, only while the run is live and the sync carries a token bucket: "current/max tokens", with "next in …" counted from the instant the chunk was synced (`nextTokenInSeconds`), "next token ready" once that instant has passed, and no timer when the bucket is full or the sync time is unknown;
- the synced points;
- the event unit's shards toward its next ascension step, as a bar with "To <step>" and "<shards> / <step size> shards" (the step and the shards counted as the event page's Reward outlook counts them: `nextAscensionStep` over the synced `currentShards` from the unit's next step, a roster that failed or never synced counting the unit as not owned); "Fully ascended" once every step is reached; nothing while the roster loads or without the event's reward ladder;
- while the run is live, one row per lane: its name, its fully cleared battles ("N/18 cleared") and, for each objective in catalog order, its icon, "cleared/battles" and a bar (the same counts as the event page's lane summary), the objective's name and count in a tooltip and to screen readers. Between runs there are no lane rows, since the game resets lanes each run.

Without an entry, a live event SHALL note that its run has no synced progress yet, and an upcoming event SHALL show nothing more. When the progress read fails the card SHALL say synced data is unavailable.

Assumptions:

- The next-token instant is the progress chunk's download time plus the synced `nextTokenInSeconds`; tokens are never computed locally.
- Lane progress resets each run, while points, currency and shards carry over between runs.

#### Scenario: Shards toward the next star

- **GIVEN** Lysander is owned at 4 stars (next step 5 stars, 180 shards) and the sync holds 150 event shards
- **WHEN** the card renders
- **THEN** it shows "To 5 stars" and "150 / 180 shards" with the bar at 83%

#### Scenario: Live run

- **GIVEN** Lysander's run 2 is live, the sync shows 4/12 tokens with the next in 1,800 seconds, synced 10 minutes ago, and Alpha has Eviscerate cleared in battles 5 and 6 only
- **WHEN** the card renders
- **THEN** it shows "4/12 tokens, next in 20 min", the points, and an Alpha row whose Eviscerate shows "2/18"

#### Scenario: Live run not synced yet

- **GIVEN** Lysander's run is live and the account has no synced entry for it
- **WHEN** the card renders
- **THEN** it notes that the run has no synced progress yet

#### Scenario: Phone width

- **WHEN** the card is narrower than 24rem (a phone)
- **THEN** each lane's name and cleared battles sit above its objectives, so the five objectives fit one line

### Requirement: Distinct loading and error states

The card SHALL show skeletons in the shape of the event tile and its summary while the catalog or the progress read is pending, and an error message when the catalog read fails.

#### Scenario: Loading

- **WHEN** the catalog read has not resolved
- **THEN** the card shows its loading skeletons

### Requirement: The card has a Home tour step

The Home page tour SHALL include a step targeting the Legendary Event card, on desktop and mobile, with localized title and content, after Daily Raids and before Upcoming events.

#### Scenario: Tour step

- **WHEN** the Home tour runs
- **THEN** a step after Daily Raids highlights the Legendary Event card
