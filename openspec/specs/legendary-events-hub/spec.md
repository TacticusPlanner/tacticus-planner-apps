# legendary-events-hub Specification

## Purpose

The Legendary Events section's hub and event page: how an event's lifecycle is derived from the catalog, how the hub lists events, what the event page shows on each of its tabs, how objective labels are localized, and how loading, failure and empty states present, on desktop and mobile.

## Requirements

### Requirement: Legendary Event lifecycle is derived from catalog run dates

For every Legendary Event in the catalog `lres` dataset the system SHALL derive one lifecycle state from `eventStageStartDatesUtc` (the run start dates), evaluated against the current UTC instant: `active` when some run start `s` satisfies `s <= now < s + 7 days`; otherwise `archived` when the event is finished; otherwise `upcoming` (with the earliest run start later than `now` as the next run start, or no run window when none is announced yet, shown as "to be announced"). An event is finished when all three run starts are listed and parseable and `now` is at or after run 3's start + 7 days; the catalog carries no `finished` flag. Only parseable run starts SHALL participate; an unparseable entry SHALL be ignored.

Assumptions:

- A run lasts 7 days from its start instant (V1's `getLegendaryEventDurationMillis`).
- `eventStageStartDatesUtc` lists the announced run starts in ISO 8601 UTC, index = run − 1, at most three (the API's `legendary-event-run-schedule`).
- The run number is derived from the index of the run start and the clock (`legendary-event-run-resolution`); the synced `currentEventRun` is sent only while a run is active and wins then, and is null between runs.

#### Scenario: Run window makes an event active

- **GIVEN** Lysander's run start is 2026-08-30T00:00:00Z
- **WHEN** the current instant is 2026-09-02T12:00:00Z
- **THEN** Lysander is `active`, and its run ends at 2026-09-06T00:00:00Z

#### Scenario: Boundary instants

- **GIVEN** the same run start
- **WHEN** the current instant is exactly 2026-08-30T00:00:00Z, and again exactly 2026-09-06T00:00:00Z
- **THEN** the event is `active` at the first instant and not `active` at the second

#### Scenario: Future run makes an event upcoming

- **GIVEN** Uthar's run start is 2026-10-04T00:00:00Z
- **WHEN** the current instant is 2026-09-20T00:00:00Z
- **THEN** Uthar is `upcoming` with next run start 2026-10-04T00:00:00Z

#### Scenario: Finished events are archived

- **GIVEN** an event whose three run starts are 2025-06-01, 2025-10-05 and 2026-02-01 (00:00 UTC)
- **WHEN** the lifecycle is derived at 2026-02-08T00:00:00Z or later
- **THEN** it is `archived`; at 2026-02-07T23:59:59Z it is still `active` (run 3)

#### Scenario: Unfinished event with no future run date is TBA

- **GIVEN** an event with fewer than three run starts, none of whose windows is current or in the future (no run start, or only run starts whose windows have passed)
- **WHEN** the lifecycle is derived
- **THEN** it is `upcoming` with no run window, the hub card reads "Start date to be announced", it sorts after dated upcoming events, and it has no Home Events row

#### Scenario: Lifecycle re-evaluates while the page stays open

- **WHEN** an event's run window ends while the hub or event page is open
- **THEN** within one minute the event's lifecycle and the displayed countdown update without a reload

#### Scenario: No valid run starts

- **GIVEN** an unfinished event whose only run start is `"not-a-date"`
- **WHEN** the lifecycle is derived
- **THEN** the event is `upcoming` with no run window (TBA), because no valid run start remains

### Requirement: The hub lists active, upcoming and archived events

`/legendary-events` (All events) SHALL list every catalog Legendary Event in four groups in this order: Active; **Up next**, the upcoming events whose next run has an announced start (ascending start); **Not announced yet**, the other upcoming events (ascending guessed start of the next run, those with no guess last); Archived (alphabetical by localized unit name). Group headings use the same label style. A group with no events is omitted; when no event is active the Up next group heads the page with nothing above it, and only when no event is active and none is up next the shared empty state "No event running." heads it. Each card SHALL show the event's plan state: when the event has a plan project or teams, a line naming the project and its team count ("Lysander plan · 11 teams", or "N teams planned" with no project); otherwise the first active event (else the first Up next event) SHALL carry a **Plan this event** button that opens the plan wizard, and the other cards say nothing about a plan. The whole card opens the event; the Plan this event button opens the wizard instead. Activating a row opens `/legendary-events/:eventId`. The old `/events` and `/events/legendary-events` routes SHALL NOT exist and SHALL NOT redirect.

#### Scenario: Hub ordering

- **GIVEN** Lysander active, Uthar upcoming (2026-10-04), Farsight upcoming (2026-10-18), Calgar upcoming with no announced date, Dante archived
- **WHEN** the hub renders
- **THEN** the rows read Lysander, Uthar, Farsight, Calgar, Dante under the Active, Up next, Not announced yet and Archived headings respectively

#### Scenario: No active event

- **GIVEN** no event is active
- **WHEN** the hub renders
- **THEN** the Up next group heads the page with no line above it, the Active heading is absent, and Uthar's card carries Plan this event when Uthar has no plan

#### Scenario: Section root redirects

- **WHEN** a signed-in user opens `/legendary-events`
- **THEN** the hub renders in place, with no redirect; opening the old `/events` or `/events/legendary-events` falls through to the app's not-found handling instead of the hub

#### Scenario: Desktop hub layout

- **WHEN** the hub renders at or above 768px
- **THEN** rows are cards in a grid that fills the page width with as many cards of at least 20rem as fit (three or four on a 1440px screen), grouped under the headings

#### Scenario: Mobile hub layout

- **WHEN** the hub renders below 768px
- **THEN** rows are full-width stacked cards under the headings, with no horizontal scrolling

### Requirement: A hub row shows the event's identity, timing and synced state

Each row SHALL show the event unit's portrait and localized name and its timing: for an active event "ends in …" with the run end as a local date and time and, when the synced entry carries `currentEventRun`, "Event N of 3"; for an upcoming event the local start date and time and "starts in …"; for an upcoming event with no announced date "Start date to be announced"; for an archived event no timing. An active row additionally SHALL show synced tokens as `current/max` and points when the synced `lre-progress` chunk has an entry for the event, and "synced data unavailable" when the player-data read failed.

#### Scenario: Active row with synced state

- **GIVEN** Lysander is active and the synced entry for `astarLysander` has `currentEventRun` 2, tokens `{ current: 5, max: 12 }` and `currentPoints` 3410
- **WHEN** the hub renders
- **THEN** Lysander's row shows "Event 2 of 3", "5/12" tokens and "3,410 points"

#### Scenario: Active row without a synced entry

- **GIVEN** Lysander is active and the chunk has no entry for it
- **WHEN** the hub renders
- **THEN** the row shows the run timing and no run number, tokens or points

#### Scenario: Upcoming row

- **GIVEN** Uthar is upcoming with next run start 2026-10-04T00:00:00Z
- **WHEN** the hub renders in the `Europe/Kyiv` timezone
- **THEN** the row shows the start as 4 Oct 2026 03:00 local and "starts in …"

### Requirement: A hub row shows the event's progress

Every hub row (active, upcoming, not announced and archived) SHALL show, below its identity and timing, the event's synced progress as Home's Legendary Event card shows it before a run (`home-legendary-event-widget`): the event unit's shards toward its next ascension step (or "Fully ascended") and each lane as one line with its points as a bar, the share of the lane's maximum points and "N/18 cleared". Lane progress carries over between runs; an event without a synced entry shows every lane at 0%. Rows SHALL show no progress while the player data loads or when its read failed. On desktop, rows in the same grid row SHALL keep their progress aligned at the bottom.

#### Scenario: Progress on every row

- **GIVEN** the synced `lre-progress` chunk has an entry for Lysander and none for Farsight
- **WHEN** the hub renders
- **THEN** both rows show the shards toward the next star and Alpha, Beta and Gamma lines, Farsight's at 0%

#### Scenario: Player data unavailable

- **GIVEN** the player-data read failed
- **WHEN** the hub renders
- **THEN** no row shows progress, and the active row says synced data is unavailable

### Requirement: The event page shows one event with in-page sections

`/legendary-events/:eventId` SHALL render the event named by `:eventId` (the catalog `lres` id, a unit snowprint id such as `astarLysander`) as one page with a tab strip of six tabs in this order: **Overview**, **Teams**, **Progress**, **Plan**, the **run tab** and **Leaderboards**, on desktop and mobile alike; the strip scrolls sideways when it does not fit. The run tab SHALL be named "Current run" while the event is active, "Next run" while it is upcoming and "Last run" once it is archived. The default tab SHALL be the run tab while the event is active, and Overview otherwise. The page title is the event unit's localized name; the page header's one-line description carries the run date and countdown ("Starts Dec 13 · in 5 days", "Ends … · in …" while active; the lifecycle words once archived or not announced), so it stays visible whichever tab is open. The page SHALL NOT render a header block of its own: one **action row** sits above the tabs, with an "About estimates" info button at the left (the note that estimates compare raw power only) and, at the right, the plan wizard button and one **More actions** menu holding Share image (once there is progress or a team to show) and the event's linked projects ("Go to Projects" while none is linked). An unknown `:eventId` SHALL replace the route with `/legendary-events`. The old `/events/legendary-events/:eventId` route SHALL NOT exist and SHALL NOT redirect.

- **Overview** shows the Teams overview (see "The Overview tab summarises the event"), the lane summary, the plan notes, then the Run status card.
- **Teams** shows the Event board (see "The Teams tab shows an Event board of the shown lanes").
- **Progress** shows the shown lanes' Synced progress grids (see `legendary-event-synced-progress`).
- **Leaderboards** shows one Eligibility leaderboard (specified in `legendary-event-eligibility`): the cross-lane leaderboard over the shown lanes when two or three are shown, and the lane's own leaderboard (with its objective icons and estimated clears) when one is. On a phone the Leaderboards tab's lane picker SHALL add an **All** choice after Gamma that shows the cross-lane leaderboard over all three lanes; it is not remembered and does not change the other tabs' lane.
- **Plan** shows, in order, the plan notes (the same notes as Overview's, when the plan is available), the collapsible Run forecast (see `legendary-event-run-forecast`), every lane's Upgrade impact section, each naming its lane (see `legendary-event-upgrade-impact`), and the Token plan, open by default (see `legendary-event-token-plan`). While the event has no teams Plan SHALL show, under the notes, one empty state ("No teams yet"): where the action row offers Plan this event it says to plan the event and repeats no action; elsewhere (archived, or the plan unavailable) it reads "No teams were planned for this event." Plan shows no lane selection and no Battles section: a battle's details open in the battle info dialog (see `legendary-event-battle-preview`).
- **The run tab** shows, in order, the Next token card with the tokens up next (see `legendary-event-token-plan`), a one-line **run status** (tokens and points from the last sync, the Inputs button and a "Run status" button that selects Overview, where the full card is) and the Last run card (see `legendary-event-run-history`). Each figure has one home: the full Run status card shows only on Overview.

The Teams, Progress and Leaderboards tabs' lane blocks (the Event board's columns, the progress grids and the leaderboard) SHALL follow one **lane selection** for the page, remembered per browser and shown above the blocks: on desktop a segmented control with a toggle per lane, pressed (with a check) while it shows, shows one, two or all three lanes (all three by default; pressing the last shown lane leaves it shown), and below 768px an Alpha / Beta / Gamma segmented single choice shows one lane at a time (the first selected lane).

The selected tab SHALL be the last path segment of the event page (`/legendary-events/:eventId/overview`, `/teams`, `/progress`, `/plan`, `/run`, `/leaderboards`); the bare event path shows the default tab. An unrecognized segment SHALL show the default tab. Old `?tab=` links carry no redirect and open the default tab. Selecting a tab SHALL write its segment as a new history entry (marked as an in-page navigation, so the page keeps its scroll), so Back returns to the previously selected tab, and SHALL keep the query string; showing the tab already selected (a jump within it) SHALL replace the entry instead. The segment is not carried to another event, so the tab resets to that event's default on navigation to another event, and it survives a reload of the same event. On mobile the tab strip SHALL stay fixed below the app header while the page scrolls, so a tab can be switched from any scroll position. On desktop the strip scrolls with the page.

#### Scenario: Known active event renders on Current run

- **WHEN** a signed-in user opens `/legendary-events/astarLysander` while Lysander is active
- **THEN** the page title is Lysander's localized name, its description reads "Ends <date> · in <countdown>", the strip reads Overview, Teams, Progress, Plan, Current run, Leaderboards, Current run is selected, the Run status card renders in it, and the progress grids of all three lanes render on Progress

#### Scenario: Upcoming and archived events open on Overview

- **WHEN** a user opens an upcoming event's page, or an archived one's
- **THEN** Overview is selected and the run tab reads "Next run", or "Last run"

#### Scenario: Unknown event id

- **WHEN** a user opens `/legendary-events/notAnEvent`
- **THEN** the route is replaced with `/legendary-events` and the hub renders

#### Scenario: Plan tab order

- **GIVEN** the event has a team
- **WHEN** the user selects Plan with only Beta shown on the other tabs
- **THEN** the page shows no lane selection, the plan notes, the Run forecast, Alpha's, Beta's and Gamma's Upgrade impact, then the Token plan, and no Battles section

#### Scenario: Plan without teams

- **GIVEN** the event has no teams
- **WHEN** the user selects Plan
- **THEN** Plan shows the plan notes and the "No plan yet" empty state, whose **Plan this event** button opens the plan wizard, and Plan this event stays in the action row above the tabs

#### Scenario: Shown lanes carry over between tabs and visits

- **GIVEN** the user switched Beta off on desktop
- **WHEN** they select Teams, then reload the page
- **THEN** the Event board and, after the reload, the Progress tab's grids show Alpha and Gamma only

#### Scenario: Mobile shows one lane at a time

- **WHEN** the page renders below 768px
- **THEN** each lane block shows one lane, picked with Alpha, Beta, Gamma, and picking Beta shows Beta's blocks on every tab

#### Scenario: All lanes on the phone Leaderboards

- **GIVEN** the page renders below 768px with Beta picked
- **WHEN** the user selects Leaderboards and picks All
- **THEN** the cross-lane leaderboard over Alpha, Beta and Gamma shows, and the Teams tab still shows Beta

#### Scenario: Mobile keeps the strip in reach

- **WHEN** the page renders below 768px and the user scrolls to the bottom of Beta's progress grid on Progress
- **THEN** the tab strip is still visible under the app header and tapping Plan switches the content without scrolling back up

#### Scenario: Tab resets per event

- **GIVEN** the user selected Plan on Lysander's page
- **WHEN** they open the page of Uthar, which is upcoming
- **THEN** Overview is selected

#### Scenario: Selected tab survives a reload

- **GIVEN** the user selected Plan, so the URL is `/legendary-events/astarLysander/plan`
- **WHEN** they reload the page
- **THEN** Plan is selected

#### Scenario: Unknown tab value falls back to the default

- **WHEN** a user opens `/legendary-events/astarLysander/delta` while Lysander is active
- **THEN** Current run is selected

#### Scenario: Back returns to the previous tab

- **GIVEN** the user arrived at Lysander's page from `/legendary-events`
- **WHEN** they select Teams, then Plan, then press Back
- **THEN** Lysander's Teams tab is shown, and a second Back returns to the tab the page opened on

### Requirement: Run status is read from the synced progress chunk

The Run status section SHALL show, from the synced `lre-progress` entry whose `id` equals the event id: "Event N of 3" from `currentEventRun` (omitted when null); tokens `current/max` with "next token in …", counted down from the instant the chunk was observed plus `nextTokenInSeconds` and read as "next token ready" once that instant has passed (omitted when the bucket is null or full); `currentPoints`; `currentShards`; and the next points milestone: the first entry of the event's own `rewards.pointsMilestones` (from its `lres` record) whose `cumulativePoints` exceeds `currentPoints`, as "Milestone M · N points to go · +E currency", or "No milestones left" when no such entry exists or the event's record is unavailable. It SHALL show the run timing from the lifecycle. It SHALL NOT show when the player data was last synced, and SHALL NOT offer its own sync control. Rows and figures SHALL be labelled by icons rather than words, each icon carrying its word as alt text: points, chests, shards, blackstone and the event's currency, whose icon is the featured faction's Hero Release currency from the datamine (Adeptus Astartes, whose Oath has no Hero Release glyph, uses the Oath seal from the May 2026 seasonal event; a generic coin when the faction has none). A star target ("4 stars") SHALL show as the shared compact progression icon. Points and shards SHALL show as two tiles side by side, each with its synced number large and, with a forecast, "→ <end of run> +gain" under it, under one caption "Now → End of run R"; the card SHALL NOT show the currency in hand or the chests claimed as figures of their own (`currentCurrency` and `currentClaimedChestIndex`, read as a count of chests opened and -1 when the API omits the field, which reads as 0, capped at the chests the shards account for while the event unit is not in the synced roster, still feed the forecast and the Reward outlook). The currency the run earns and what is left after opening chests, and the note on goals counted from a linked project, SHALL sit in an "i" info popover by the caption. It SHALL carry the Inputs button (see `legendary-event-run-inputs`) and, on Overview, the Reward outlook (see `legendary-event-reward-projection`). With a synced entry the synced values and the current run's forecast share the tiles (see `legendary-event-run-forecast`), and Overview's outlook is the compact one. When the chunk has no entry for the event it SHALL show a "no synced progress for this event yet" body, the run timing, the Inputs button and the outlook computed from zero.

Assumptions:

- Each event carries its own reward ladder in `rewards`; ladders may differ between events. `pointsMilestones` is ordered by `cumulativePoints` ascending.
- Tokens and regeneration come from the sync, never computed locally.

#### Scenario: Populated run status

- **GIVEN** Lysander's synced entry has `currentEventRun` 1, tokens `{ current: 3, max: 12, nextTokenInSeconds: 5400 }`, `currentPoints` 3410, `currentCurrency` 120, `currentClaimedChestIndex` 4, `currentShards` 125, and the first milestone above 3,410 in Lysander's `rewards.pointsMilestones` is `{ milestone: 14, cumulativePoints: 3500, engramPayout: 60 }`
- **WHEN** the section renders
- **AND** the chunk was observed at the current instant
- **THEN** it shows "Event 1 of 3", "3/12 tokens, next in 1 hr 30 min", a points tile "3,410", a shards tile "125", and "Milestone 14 · 90 points to go · +60 currency", and no currency or chests figure

#### Scenario: Next-token countdown advances between syncs

- **GIVEN** the same entry, observed 2 hours before the current instant
- **WHEN** the section renders
- **THEN** it shows "3/12 tokens, next token ready"

#### Scenario: Event not in the synced chunk

- **GIVEN** the synced `lre-progress` array has no entry for `votanUthar`
- **WHEN** Uthar's run status renders
- **THEN** it shows the run timing, the "no synced progress for this event yet" body, the Inputs button and the outlook with a "No synced progress yet" note

#### Scenario: No last-synced age

- **GIVEN** the player-data manifest `syncedAt` is 25 minutes before now
- **WHEN** the section renders
- **THEN** it shows no sync time and no sync button inside the section

#### Scenario: End-of-run extras in the info popover

- **GIVEN** a synced Lysander entry and a project with goals targeting the event
- **WHEN** the user opens the "i" by the "Now → End of run" caption
- **THEN** the popover names the currency the run earns and what is left after the chests, and the goals counted with an Open project link, and the card itself shows only the points and shards tiles

#### Scenario: Adeptus Astartes currency is the Oath seal

- **GIVEN** Lysander's event, featuring the Adeptus Astartes
- **WHEN** the milestone line renders "+340" with the event's currency icon
- **THEN** the icon is the red Oath seal, not the Astartes Requisition scroll

#### Scenario: Ladder is per event

- **GIVEN** Uthar's ladder has 54 chests and Lysander's 60
- **WHEN** each event's run status renders
- **THEN** each card's milestone line and outlook read that event's own ladder

### Requirement: Objective labels and icons are derived from the catalog filter

An objective's display label SHALL be built from its catalog filter `{ kind, target, exclude }`, not from the catalog's English `name`: `Trait` → the `traits` entry for `target`; `DamageType` → the `damageTypes` entry; `Faction` → the `factions` entry; `Alliance` → the `common:alliances` entry; `MinHits` / `MaxHits` → the `legendaryEvents` templates "Min {{n}} hits" / "Max {{n}} hits"; `AttackType` → "Ranged", and with `exclude` "Melee"; any other `exclude: true` label is the template "No {{label}}". When a namespace lacks the target the catalog `name` is the fallback. Each objective SHALL carry its icon (`legendary-event-synced-progress`).

#### Scenario: Trait label in German

- **GIVEN** the UI language is `de` and `traits:Resilient` is "Widerstandsfähig"
- **WHEN** the `No Resilient` objective label renders
- **THEN** it reads the German "No {{label}}" template applied to "Widerstandsfähig", with the Resilient trait icon

#### Scenario: Hits label

- **WHEN** the `{ kind: "MinHits", target: "5" }` objective label renders in English
- **THEN** it reads "Min 5 hits"

#### Scenario: Fallback to catalog name

- **GIVEN** a `DamageType` target with no `damageTypes` entry
- **WHEN** the label renders
- **THEN** the catalog `name` is shown

### Requirement: Lane overview section

Each Event board lane column SHALL show on its title row the lane's name, its allowed factions chip, its enemy factions chip and its battle count ("18 battles") as an underlined link that opens the battle info dialog (see `legendary-event-battle-preview`), and under it the roster potential line (`legendary-event-roster-potential`). The column SHALL NOT show the lane's kill points per battle: each battle's details show them (see `legendary-event-battle-preview`). The lane's objectives with their scores are the column's unit-table headings. The Teams tab SHALL NOT repeat the "how points work" disclosure (feedback Dec 10): the run tab's Synced progress section keeps it. Each battle's points SHALL remain available through the roster potential map's column label and tooltip.

#### Scenario: Lane column figures

- **WHEN** Lysander's Event board renders
- **THEN** the Alpha column's title row shows "Alpha", its allowed factions chip, its enemy factions chip (Orks) and "18 battles" as a link, then "Roster potential: up to battle D", no kill points line, and five objective headings (Eviscerate 75, Suppressive Fire 95, Flying 80, Min 5 hits 85, No Resilient 40), and no "how points work" disclosure shows on the Teams tab
- **WHEN** the user presses "18 battles"
- **THEN** the battle info dialog opens at Alpha's first battle that isn't fully cleared

### Requirement: Loading and failure states are distinct

While the catalog `lres` read is pending the hub and event page SHALL show a skeleton body. If it fails they SHALL show an error body with a retry action that re-runs the read. If the catalog read succeeds and the player-data read fails, the hub rows and the Run status section SHALL still render catalog-derived content and show "synced data unavailable" where synced values would appear.

#### Scenario: Catalog pending

- **WHEN** the `lres` dataset has not loaded
- **THEN** the hub shows a skeleton list and no headings

#### Scenario: Catalog failure

- **WHEN** the `lres` read rejects
- **THEN** the hub shows the error body with Retry, and Retry re-issues the read

#### Scenario: Player data unavailable

- **GIVEN** the catalog loaded and the player-data chunk read rejected
- **WHEN** the event page renders
- **THEN** Run status shows the run timing and "synced data unavailable" in place of run, tokens, points, currency, chests and shards

### Requirement: The Events pages have Joyride tours

The hub SHALL have a page tour with steps for the Active group (or the no-event empty state) and one upcoming row (the first of Up next, else of Not announced yet), on desktop and mobile. The event page SHALL have a page tour that targets, in order, on Overview the tab strip, the lane summary and the Run status card; on Teams the Event board and the first shown lane's Teams section (which holds its Create team button); on Progress the progress grid; on Plan the Token plan header and the Upgrade impact section (see `legendary-event-upgrade-impact`), both left out while Plan shows its no-teams empty state; on the run tab the Next token card, the Run status card's Run inputs button and the Last run card when it renders (see `legendary-event-run-history`); and on Leaderboards the Eligibility leaderboard (cross-lane, or the lane's own with one lane shown); the same steps on desktop and mobile. Each step SHALL first open its tab, so stepping back across tabs shows the right one. The Next token step SHALL target the card in whichever state it renders (token or empty state). Every step's tooltip SHALL lie fully inside the viewport when it shows; a tall target such as an expanded Token plan is highlighted by its header, not its whole list. Step titles and content SHALL be localized in en/de/es/fr.

#### Scenario: Event page tour on desktop

- **WHEN** the page tour starts on `/legendary-events/astarLysander` at or above 768px
- **THEN** steps highlight the tab strip, the lane summary and Run status, then the Event board and the first Teams section, then the progress grid, then the Token plan header and the Upgrade impact section (when the event has teams), then the Next token card, Run inputs and Last run (when the card renders), then the Eligibility leaderboard, each on its tab and visible when its step shows

#### Scenario: Event page tour on mobile

- **WHEN** the page tour starts below 768px
- **THEN** the same steps run in the same order; the strip step targets the sticky strip and each step follows the switch to its tab, each target scrolled into view

#### Scenario: Token plan step with a long plan

- **GIVEN** the Token plan is expanded with 24 tokens on a 1280 by 784 viewport
- **WHEN** the tour reaches the Token plan step
- **THEN** the Token plan header is highlighted, the tooltip's title, text and buttons are all inside the viewport, and the step does not scroll the list out of view

#### Scenario: No Plan steps without teams

- **GIVEN** the event has no teams
- **WHEN** the event page tour runs
- **THEN** it goes from the progress grid straight to the Next token card

### Requirement: The Overview tab summarises the event

The Overview tab SHALL show, in order, a **Teams overview** (see "The Overview Teams overview summarises each lane's teams"), the **lane summary**, the plan notes when the plan is available, then the **Run status card** (the run tab shows the same card without the Reward outlook) with, unless the event is archived, a **Go to current run** button ("Go to next run" while upcoming) that selects the run tab, on every screen size. The lane summary SHALL have one row per lane whose first line carries the lane's name, its earned points of its maximum ("3,622 / 9,000") and that share as a whole percentage rounded down ("40%"), and the count of fully cleared battles ("7 fully cleared", a battle counting when all six of its cells are cleared) only when at least one battle is; then a full-width bar, and an **objectives line** with one column per lane objective in the lane's objective order, five to a row on every screen size (the objective's icon and "cleared/battles" above a bar where cleared is the number of the lane's battles whose synced progress has that objective cleared, in the same accent colour as the lane bar), with a **Now / Roster potential** control (see "The lane summary previews the roster potential"). The plan notes' heading SHALL carry an info button holding what the notes are for, with no description line under the heading, and a **Go to Plan** button that selects the Plan tab, which the same notes head. The notes are a planner-only input, so they SHALL save as they are typed (shortly after the last keystroke, on leaving the field and on leaving the page) with a Saving / Saved line and no Save or Discard buttons; a failed save says the notes were not saved. The Eligibility leaderboard is on Teams only, on every screen size. Activating a lane summary row SHALL select the run tab with that lane shown (added to the shown lanes on desktop, picked on mobile) and scroll the page so that lane's Synced progress grid is at the top of the viewport (below the sticky strip on mobile). When the synced progress read failed the lane summary SHALL show "synced data unavailable" in place of the figures and the objectives line; when the event has no synced entry it SHALL show 0 of the maximum for each lane and 0 of the battle count for each objective.

#### Scenario: Notes lead to Plan

- **WHEN** the user presses Go to Plan on Overview's plan notes
- **THEN** the Plan tab is selected with the same notes at its top

#### Scenario: Lane summary figures

- **GIVEN** Lysander's synced entry yields Alpha 3,410 of 9,000 earned with 7 of 18 battles fully cleared
- **WHEN** Overview renders
- **THEN** the Alpha row reads "Alpha", "3,410 / 9,000", "37%" and "7 fully cleared", with a bar at about 38%

#### Scenario: No fully cleared battle

- **GIVEN** Beta has no battle with all six cells cleared
- **WHEN** Overview renders
- **THEN** the Beta row shows no fully cleared count

#### Scenario: Lane summary objective counts

- **GIVEN** Lysander Alpha has five objectives and the synced entry clears the first objective in 11 of 18 battles, the fourth in 7 and the fifth in 8
- **WHEN** Overview renders
- **THEN** the Alpha objectives line shows five columns in one row whose first reads "11/18" over a bar at about 61%, the fourth "7/18" and the fifth "8/18", each led by the objective's icon

#### Scenario: Lane summary jumps to the grid

- **WHEN** the user activates the Beta row
- **THEN** the run tab becomes selected with Beta shown and the Beta Synced progress grid heading is scrolled into view

#### Scenario: Progress unavailable

- **GIVEN** the `lre-progress` read rejected
- **WHEN** Overview renders
- **THEN** each lane row shows "synced data unavailable", no objectives line, and remains activatable

#### Scenario: No synced entry

- **GIVEN** the event has no synced entry, or a lane has no synced record
- **WHEN** Overview renders
- **THEN** that lane's objectives line reads "0/18" for every objective

#### Scenario: Run tab and Plan order with a plan

- **GIVEN** an active event with teams that have depths
- **WHEN** the page opens
- **THEN** Current run shows, top to bottom, the Next token card with the tokens up next, then the Run status card, and Plan shows the Run forecast, the Upgrade impact, the Token plan and the plan notes

### Requirement: Home links target the Legendary Events section

The Home events widget's Legendary Event rows SHALL link to `/legendary-events/:eventId` and its "open Legendary Events" link to `/legendary-events`.

#### Scenario: Home row link

- **GIVEN** Lysander is active
- **WHEN** the Home events widget renders
- **THEN** Lysander's row links to `/legendary-events/astarLysander`

### Requirement: A hub row lists every run's date of an unfinished event

A row of an active or upcoming event SHALL list runs 1 to 3 with their start dates: the announced date, or the guessed start (`legendary-event-run-date-estimate`) as "~<month year> (guess)", or "date unknown" when there is no guess. An archived row SHALL list none.

#### Scenario: Upcoming event with one announced run

- **GIVEN** Bile is upcoming with run 1 announced for 8 November 2026 and no other run announced
- **WHEN** the hub renders in English
- **THEN** Bile's row lists "Run 1: Nov 8, 2026", "Run 2: ~May 2027 (guess)" and "Run 3: ~Oct 2027 (guess)"

### Requirement: The Teams tab shows an Event board of the shown lanes

The Teams tab SHALL show, after the lane selection, an Event board headed **Teams**, with a **Leaderboards** button at the right of the heading that selects the Leaderboards tab, laid out like V1's Teams tab: one column per shown lane in lane order, laid out by the board's own width rather than the screen's: lanes share a row only when each has room for its five objective columns of at least 8rem (about 41rem each: two a row from 84rem of board width, three from 127rem), and stack below that, so no objective column is clipped and every tile keeps room for its name (a 1440px screen with the sidebar shows one lane a row). Each column SHALL show its name, then its allowed-units rule as the shared allowed factions chip (the factions of the units the lane allows, the rule as its note; the rule as text when the lane allows no known unit), its enemy factions chip and its battle count on one title row (on a phone, below 640px, the two chips take a row of their own under the name and battle count), then its overview figures (see "Lane overview section"), a unit table, then the lane's Teams section with its team cards, Create team and Suggest teams (see `legendary-event-teams`), so a lane's teams are edited in place. The unit table SHALL have one column per objective in objective order, headed in two short lines: its icon and points, then "cleared/battles" from synced progress (omitted while progress is unavailable) and its label, cut with an ellipsis, listing every unit the lane allows that satisfies it: owned units first by power, strongest first, then units the player does not own, marked "Locked"; a dashed line SHALL follow the fifth unit. Pressing objective headings SHALL select them: the selected objectives merge into one leading column listing the units that satisfy all of them, until the selection is cleared. Pressing a unit SHALL do what pressing its column does: in an unselected column it selects that column's objective; in the selected (merged) column it clears the selection. While any objective is selected a toolbar above the table SHALL show a **Team for N objectives** button, which opens the page's team editor on a new team with the selected objectives and no members, and an icon button that clears the selection. Every unit SHALL show as a unit chip (see the unit chip requirement), in the unit table and on the team cards alike; no chip SHALL show stars, which appear only in the unit details. Once teams have loaded, an objective no saved team covers SHALL be marked "No team" (a dashed heading edge and a red dot by its points, "No team" for assistive technology) only when one of the lane's Suggest teams proposals (the ones Suggest teams offers with its default options, see `legendary-event-team-suggestions`) covers it; an objective no proposal covers SHALL show no mark, as no team the roster can build would cover it. Each column SHALL list its best seven units (the dashed team line still under the fifth) by default, on every screen size; a button at the end of the list shows all or the best seven again (see "Event board unit lists show the best seven or all"). On a phone (below 768px) the unit table SHALL NOT scroll vertically inside the page. The unit table scrolls in both directions inside its box; its heading row SHALL stay at the top and span every column, moving sideways with the columns when they are wider than the box.

The Teams tab SHALL NOT show a leaderboard; the Eligibility leaderboard is on the Leaderboards tab.

#### Scenario: Board shows the shown lanes

- **GIVEN** Alpha and Beta each have one saved team and all three lanes are shown
- **WHEN** the user opens the Teams tab
- **THEN** the board is headed Teams with a Leaderboards button, and shows three lane columns with their figures and objectives, one team card in Alpha and in Beta, Gamma's empty state, and no leaderboard; the Leaderboards button opens the Leaderboards tab with the cross-lane leaderboard

#### Scenario: Uncovered objective

- **GIVEN** no saved Alpha team covers Alpha's second objective, and one of Alpha's Suggest teams proposals covers it
- **WHEN** the Event board renders
- **THEN** that objective's heading has a dashed edge and a red dot, and reads "No team" to assistive technology

#### Scenario: Uncovered objective no proposal covers

- **GIVEN** no saved Alpha team covers Alpha's fifth objective and no Suggest teams proposal covers it either
- **WHEN** the Event board renders
- **THEN** that objective's heading shows no "No team" mark

#### Scenario: A unit picks its column

- **GIVEN** no objective is selected in Alpha
- **WHEN** the user presses the first unit in Alpha's first column
- **THEN** Alpha's first objective is selected, no team editor opens, and Team for 1 objective appears; pressing it opens the team editor with that objective and no members

#### Scenario: Objective selection

- **GIVEN** the user presses Alpha's first and second objective headings
- **WHEN** the table renders
- **THEN** its first column lists only the units satisfying both, and Clear selection restores one column per objective

#### Scenario: One lane shown

- **GIVEN** the user switches Alpha and Gamma off
- **WHEN** the Teams tab renders, now or after a reload
- **THEN** only Beta's column shows, the Leaderboards tab shows Beta's own leaderboard, and Beta's switch cannot be turned off

#### Scenario: Lane rule as allowed factions

- **GIVEN** Lysander's Beta lane allows every unit except Chaos
- **WHEN** the Event board renders
- **THEN** Beta's title shows its name and the allowed factions chip listing the factions of its allowed units, with "No Chaos" as the chip's note

### Requirement: Each Event board lane names its enemy factions

Each Event board lane column SHALL show, after its allowed factions chip, an enemy factions chip ("Enemies" and the faction icons, headed "Enemy factions" in its hint), as V1's "vs Black Templars" track header (Discord feedback Dec 13). The factions SHALL come from the enemies in the waves of the lane's catalog battles (`lre-battles`) resolved through the `npcs` dataset, ordered by how many of the lane's enemies belong to each, most first; the first one SHALL be the icon a phone shows. Enemies the dataset cannot resolve SHALL be left out. Until both reads are in, or when either fails, or when the lane has no resolved enemies, the column SHALL show no enemy chip.

#### Scenario: One enemy faction

- **WHEN** Lysander's Event board renders with the catalog battles and NPCs loaded
- **THEN** Alpha's enemy chip shows Orks, Beta's Black Templars and Gamma's Black Legion

#### Scenario: Mixed enemy factions, most first

- **GIVEN** Fabius Bile's Alpha lane spawns mostly Thousand Sons, then Black Legion, Death Guard and World Eaters
- **WHEN** its Event board renders
- **THEN** Alpha's enemy chip lists Thousand Sons, Black Legion, Death Guard and World Eaters in that order, and a phone shows the Thousand Sons icon with "+3"

#### Scenario: Stars only in the details

- **GIVEN** the user owns `templHelbrecht` at Legendary with 4 red stars, and a saved Alpha team includes him
- **WHEN** the Event board renders
- **THEN** neither his chip on the team card nor his chip in Alpha's unit table shows stars, and his details show four red stars

### Requirement: A unit chip shows a unit's name, ascension, rank and abilities

A unit chip on the event page SHALL show:

- **The unit's display name** (the localized name the rest of the app shows, e.g. "Helbrecht"), on one line, cut with an ellipsis when it doesn't fit and never wrapped.
  - **Beside the portrait** (a row, with the ability levels side by side under the name), **under the portrait** or **across the top**, above the portrait. Every chip in one place SHALL use the same layout:
    - **The unit table** (and the Teams overview's top-seven popover): a V1-style **tile**: square-edged, on the rank colour (stronger than the chips' shading), a 32px portrait with its rarity badge, a 24px rank icon, then the name with the ability levels side by side under it.
    - **Team cards:** a **card**, five across the team card (six with the reserve): the portrait with its rarity badge and its rank icon on its two lower corners, the same size, then the name, then the ability levels side by side, centred, shaded in the rank colour as the tile is; each part still follows the unit tile view.
    - **Token cards:** beside the portrait, with the ability levels side by side.
    - **The team picker:** shows no name on the chip.
- **The portrait.**
- For an owned unit:
  - **a rarity badge** on the portrait: the game's lettered rarity hexagon (C, U, R, E, L or M for Common to Mythic, from the unit's current ascension), the same art the app shows for rarity elsewhere;
  - its **rank icon**;
  - its **active and passive ability levels** ("A{n}" and "P{n}": side by side in a row, one over the other when the name is on top).
- The rarity SHALL NOT be shown by a coloured ring, and the chip SHALL NOT show stars.

States:

- **Locked unit** (the player doesn't own it): muted name, greyed portrait, "Locked" instead of rank and abilities, no badge, no rank shading.
- **Ownership unknown** (no roster: signed out or not synced): the name and portrait only.

The chip's accessible name SHALL spell out the unit's long name (see the details requirement), its rarity, its rank and its ability levels. For a locked unit it SHALL be the name and "not unlocked", as today.

#### Scenario: Owned unit chip

- **GIVEN** the user owns `templHelbrecht` at Legendary with 4 red stars, rank Diamond 1, active 8 and passive 8
- **WHEN** his chip renders in English
- **THEN** it shows "Helbrecht", his portrait with an "L" badge, the Diamond 1 rank icon and "A8" and "P8"
- **AND** its accessible name reads "High Marshal Helbrecht, Legendary, Diamond I, Active ability level 8, passive ability level 8"

#### Scenario: Long name is cut, not wrapped

- **GIVEN** the language is German and the chip is for the unit whose display name is "Der Schöpfungsvater" (19 characters)
- **WHEN** it renders in an 8rem table column
- **THEN** the name shows on one line ending in an ellipsis, and the chip's height matches the other chips in the column

#### Scenario: Name beside the portrait when it fits

- **GIVEN** the user owns `templHelbrecht`, and only Alpha is shown, so the unit table's columns are wider than 8.5rem
- **WHEN** his chip renders in the unit table
- **THEN** "Helbrecht" sits beside his portrait and rank icon, with "A8" and "P8" side by side under it, in a single row

#### Scenario: Board chips are tiles

- **GIVEN** all three lanes are shown on a 1920px screen
- **WHEN** `templHelbrecht`'s chip renders in the unit table
- **THEN** it is a tile: his 32px portrait with its "L" badge, the 24px Diamond 1 rank icon, then "Helbrecht" over "A8 P8", on the Diamond colour, and the lanes stack so each column is at least 8rem wide

#### Scenario: Locked unit chip

- **GIVEN** the user doesn't own `templAncient`
- **WHEN** his chip renders in a unit table
- **THEN** it shows "Thoread" muted, a greyed portrait and "Locked", with no badge, rank icon, ability levels or rank shading

#### Scenario: No roster

- **GIVEN** the user isn't signed in
- **WHEN** the Event board renders
- **THEN** every chip shows only the unit's name and portrait

### Requirement: A unit chip offers the unit's details

A unit chip SHALL offer a details panel. It SHALL replace the native title tooltip and contain:

- **The unit's long name:** the first of the unit's other names in the current language when it has one that differs from the display name; otherwise the display name.
- **Its rarity:** letter badge, rarity name and its stars (or mythic wings).
- **Its rank name.**
- **Its ability levels**, in words ("Active 8 · Passive 8").
- **Its damage types by source**, for a character the catalog knows, owned or locked: one line each for Melee, Ranged, Active ability and Passive ability with the damage type icons and names, and the hits for the melee and ranged attacks ("Melee · Power · 3 hits"). A source with no damage SHALL be left out, and ability damage the unit only reacts to (its damage-profile exclusions) SHALL NOT be listed.

A locked unit's details SHALL show the long name, "Not owned" and its damage types. With no roster they SHALL show the long name and damage types only.

The details panel (opened by a click, Enter or a long-press) SHALL end with an **Open in Library** link to the unit's Library character page (`/library/characters/:id`), which shows its abilities at the player's levels, for owned and locked units alike. The hover/focus tooltip SHALL NOT hold the link, so it stays non-interactive. A tap on a chip SHALL NOT navigate by itself.

Opening the details:

- **With a mouse:** on hover after a short delay; hidden on leave.
- **With the keyboard:** on focus, where the chip can take focus. A unit-table chip is a button that starts a team. A Teams card member chip SHALL be a button that opens the details panel on click or Enter. Chips inside another control (a picker tile) or a popover (token cards) SHALL NOT be separate tab stops; there, keyboard users rely on the chip's accessible name.
- **Moving through a unit table:** each lane's unit table SHALL be a single Tab stop (the last focused unit, at first the top of the first column). The arrow keys SHALL move between units (up and down within a column, left and right to the next column with units), and Home and End to a column's first and last unit. The table SHALL describe this to assistive technology ("Use the arrow keys to move between units.").
- **Focus ring:** a focused chip SHALL show the full-strength focus ring, at least 3:1 against the card.
- **On touch:** a long-press of about half a second SHALL open the same details as a panel that a tap outside closes. A normal tap SHALL keep the chip's own action (unit table: start a team; team card: open the details), and a long-press SHALL NOT also trigger that action.

#### Scenario: Hover shows details

- **GIVEN** the user owns `templHelbrecht` at Legendary with 4 red stars, rank Diamond 1, active 8 and passive 8
- **WHEN** the user hovers his chip with a mouse
- **THEN** the details show "High Marshal Helbrecht", the "L" badge with "Legendary" and four red stars, "Diamond I", and "Active 8 · Passive 8"

#### Scenario: Details fall back to the display name

- **GIVEN** a unit with no other name in the current language
- **WHEN** its details open
- **THEN** they show its display name as the long name

#### Scenario: Keyboard focus on a table chip

- **WHEN** a keyboard user tabs to a unit-table chip
- **THEN** its details show, and Enter starts a team with that unit as before

#### Scenario: One Tab stop per unit table

- **GIVEN** the board shows three lanes with their unit tables
- **WHEN** a keyboard user presses Tab from the lane selection
- **THEN** each lane's unit table takes one Tab stop, not one per unit
- **AND** the arrow keys move focus between that table's units, and Tab leaves the table

#### Scenario: Team card member details from the keyboard

- **WHEN** a keyboard user focuses a member chip on a Teams card and presses Enter
- **THEN** the member's details panel opens

#### Scenario: Long-press on touch

- **GIVEN** a touch device
- **WHEN** the user long-presses a unit-table chip
- **THEN** the details panel opens, the team editor doesn't open, and a tap outside closes the panel

#### Scenario: Normal tap on touch

- **GIVEN** a touch device
- **WHEN** the user taps a unit-table chip
- **THEN** the team editor opens on a new team starting with that unit, and no details panel opens

#### Scenario: Locked unit details

- **GIVEN** the user doesn't own `templAncient`
- **WHEN** his chip's details open
- **THEN** they show "Ancient Thoread" and "Not owned", and no rarity, rank or ability levels

#### Scenario: Details panel links to the Library

- **GIVEN** the Next token card on LRE › Current run shows `templHelbrecht` in its team
- **WHEN** the user taps his chip
- **THEN** the details panel opens with an "Open in Library" link to `/library/characters/templHelbrecht`
- **AND** following it opens his Library page, and Back returns to the event page

#### Scenario: Hover tooltip has no link

- **WHEN** the user hovers a unit chip with a mouse
- **THEN** the tooltip shows the details without the "Open in Library" link

#### Scenario: Details list damage types by source

- **GIVEN** the catalog lists `templHelbrecht` with Power melee (3 hits), Bolter ranged (2 hits) and Bolter active ability damage, and no passive ability damage
- **WHEN** his chip's details open
- **THEN** they show "Melee" with Power and "3 hits", "Ranged" with Bolter and "2 hits", and "Active ability" with Bolter
- **AND** no "Passive ability" line

#### Scenario: Damage the unit only reacts to is left out

- **GIVEN** `thousSekhetar`'s catalog passive ability damage is Psychic, which his damage-profile exclusions name
- **WHEN** his chip's details open
- **THEN** no "Passive ability" line lists Psychic

### Requirement: Players choose what Legendary Event unit tiles show

The Legendary Event settings dialog SHALL carry a **Unit tiles** section: one switch per tile part (Portrait, Name, Rarity, Rank, Rank shading, Active ability, Passive ability, Healer / Mechanic, Relic) and a preview chip drawn with the current choice. Each switch SHALL save at once to the account's `legendaryEventTileHidden` setting (its own field, not the shared preferences). Every part SHALL default to shown.

#### Scenario: Hiding a part

- **GIVEN** every tile part is shown
- **WHEN** the player turns Name off in the Unit tiles settings
- **THEN** the preview chip and every unit chip on the Legendary Events pages drop the name, and the account's `legendaryEventTileHidden` lists `Name`

### Requirement: A unit tile keeps its portrait or its name

While the portrait or the name is hidden, the other one's switch SHALL be disabled. A place that names the unit itself (the team picker) SHALL keep the chip's portrait whatever the view.

#### Scenario: Portrait hidden

- **GIVEN** the player hid the portrait
- **WHEN** the Unit tiles settings show
- **THEN** the Name switch is on and disabled

### Requirement: Every Legendary Event unit chip follows the unit tile view

Every unit chip on the Legendary Events pages (the Event board, team cards, the team picker, token cards, the plan wizard's Teams step and the team suggestions dialog) SHALL leave out each part the view hides. Its accessible name SHALL keep the full description.

#### Scenario: Ability levels hidden

- **GIVEN** the player hid Active ability and Passive ability
- **WHEN** a team card renders an owned unit
- **THEN** its chip shows no "A" or "P" level, and its accessible name still lists both levels

#### Scenario: Shading off

- **GIVEN** the player hid Rank shading
- **WHEN** the Event board renders
- **THEN** no owned chip is tinted in its rank colour

### Requirement: A unit chip shows the equipped relic

With Relic shown, an owned unit's chip SHALL show the relic the unit has equipped, beside its Healer / Mechanic icons. Without the portrait, a shown rarity badge SHALL take the portrait's place.

#### Scenario: Relic equipped

- **GIVEN** the player owns a unit with a relic equipped and Relic is shown
- **WHEN** its chip renders with room for its icons
- **THEN** the chip shows the relic's icon

### Requirement: The Overview Teams overview summarises each lane's teams

The Teams overview (signed in; hidden while the plan failed to load, a skeleton while it loads) SHALL have one row per lane (Alpha, Beta, Gamma) with the lane's name, its saved team count and how many battles those teams still have points to earn in ("2 teams · 6 battles to clear": a battle counts when a complete team's depth, manual or estimated, is past it and it still holds points for that team: defeat-all, an objective the team covers, or kill score or high score short of the synced progress; "nothing left to clear" when none does), "No teams yet" when the lane has none. While the lane's roster potential is ready the row SHALL name the **strongest objective** and the **weakest objective**: the ones with the highest and the lowest roster potential depth (the first in catalog order on a tie), each on its own line marked by a rising or falling trend icon (named "Strongest objective" / "Weakest objective" for assistive technology) with the objective's icon, "<objective> · up to battle D" ("can't clear battle 1 yet" at depth 0); when every objective reaches the same depth one line reads "Every objective up to battle D" instead. With a synced roster the row SHALL end with one column per objective in catalog order, five to a row on every screen size, laid out as the lane summary's objectives line so the columns line up: the objective's icon centred over, in place of the bar, a column-wide chip with the number of owned characters the lane allows that satisfy it, showing the rank icon of, and shaded in the rank colour of, the rounded average rank of the strongest five of them as the Event board orders them (fewer when fewer are owned; no icon or shading when none is owned). Each chip SHALL be its own button (not part of the row's jump) that opens a popover with the objective, an explanation of the count and the average rank (the rank shown as its icon beside its name), and the strongest seven characters as the Event board's unit chips, one per row. Activating a Teams overview row SHALL select Teams with that lane shown and scroll its Teams section into view.

#### Scenario: Teams overview counts

- **GIVEN** Alpha has no synced progress and two saved teams, one with a manual depth of 6 and one without a depth or an estimate, and Gamma has none
- **WHEN** Overview renders signed in
- **THEN** the Alpha row reads "2 teams · 6 battles to clear" and the Gamma row reads "No teams yet"

#### Scenario: Teams overview strongest and weakest objectives and roster per objective

- **GIVEN** Alpha's roster potential reaches its five objectives to battles 14, 3, 9, 3 and 12, and nine owned allowed characters satisfy the first objective, the strongest five at Diamond 1 three times and Gold 1 twice
- **WHEN** Overview renders
- **THEN** the Alpha row's strongest line reads "<first objective> · up to battle 14", its weakest line reads "<second objective> · up to battle 3", and its first objective column shows a chip "9" with the Gold 3 rank icon and Gold shading
- **WHEN** the user activates that chip
- **THEN** a popover explains the count and the average rank and lists the strongest seven characters, and Teams is not opened

#### Scenario: Teams overview jumps to the lane's teams

- **WHEN** the user activates the Beta Teams overview row
- **THEN** Teams becomes selected with Beta shown and Beta's Teams section is scrolled into view

### Requirement: The lane summary previews the roster potential

A **Now / Roster potential** segmented control beside the lane summary heading SHALL switch the whole card: Roster potential (offered once any lane's roster potential is ready, otherwise disabled with the reason) shows each lane whose potential is ready with its points as the earned points plus the potential's points left (capped at the maximum) the gain over the synced points in brackets ("(+1,745)") and that percentage, a part of each bar in a second colour from the earned share to that share, and each objective counting the battles cleared or within a saved team's or the roster's reach with its gain in brackets beside its bar ("(+7)"); a lane whose potential is not ready keeps its synced figures.

#### Scenario: Roster potential preview

- **GIVEN** Alpha has 4,977 of 9,000 earned and its roster potential has 2,000 points left and reaches the first objective in battles 1 to 14
- **WHEN** the user picks Roster potential
- **THEN** the Alpha row reads "6,977 / 9,000" and "77%", "(+2,000)", its bar is in the lane colour to about 55% and in the potential colour to about 78%, and its first objective reads "14 / 18 (+3)"

### Requirement: Event board unit lists show the best seven or all

Each Event board lane SHALL list its columns' best seven units by default, with one button at the end of the list, under the table: **Show all** (offered only when a column has more than seven units), which reads **Show best 7** once all show. A lane SHALL never collapse to its objective headings (feedback Dec 10), and the lane SHALL NOT show a Units control above the table. Under the listed units one more row SHALL show, per column, **+N**: the units the column leaves hidden past the seventh (the row is left out when nothing is hidden, and once all show). Pressing a +N shows all of the lane's units.

#### Scenario: Show all and back

- **GIVEN** Alpha's first column lists 12 units and its second 5
- **WHEN** the table renders
- **THEN** each column lists at most seven, the last row reads "+5" under the first column and nothing under the second, and Show all is offered; pressing it lists every unit, the +N row goes away and the button reads Show best 7

#### Scenario: No collapse

- **WHEN** any lane renders
- **THEN** no Collapse or Expand button shows, and every lane lists units under its objective headings

### Requirement: Synced figures are flagged while another event is live

While another Legendary Event is live, or was live at the last sync, the event page (on every tab) and the plan wizard SHALL show an info note for an unfinished event that has a synced `lre-progress` entry. The last sync SHALL be the later of the last complete sync and the last download of the `lre-progress` chunk. While the other event is live, the note SHALL name it and say that the points, chests and targets may be wrong until it ends and the player syncs again. After it ends, the note SHALL say the figures were synced while it was live and may be wrong until the player syncs again. The note SHALL NOT be dismissable. It SHALL NOT show on an event during its own run when the last sync was made during that run, on a finished event, without a synced entry, or when no other event is live now or was live at the last sync.

Assumptions:

- While an event is live, the Tacticus API can return that event's progress for other events. The planner does not detect which values are affected and corrects only a chest count higher than the unit's shards account for (`legendary-event-reward-projection`), so the note still shows.

#### Scenario: Looking ahead during a live event

- **GIVEN** Lysander's event is live and Uthar's is upcoming with a synced entry
- **WHEN** the user opens Uthar's page or its plan wizard
- **THEN** a note says Lysander's event is live and Uthar's figures may be wrong

#### Scenario: The live event ended since the last sync

- **GIVEN** the player last synced while Lysander's event was live, and it has since ended
- **WHEN** the user opens Uthar's page
- **THEN** a note says the figures were synced while Lysander's event was live, and it is gone after the next sync

#### Scenario: The event's own run started after a sync during another event

- **GIVEN** the player last synced while Lysander's event was live, and Farsight's run has since started
- **WHEN** the user opens Farsight's page
- **THEN** a note says the figures were synced while Lysander's event was live

#### Scenario: The live event itself

- **GIVEN** Lysander's event is live and the player last synced during it
- **WHEN** the user opens Lysander's page
- **THEN** the note does not show
