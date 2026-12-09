## MODIFIED Requirements

### Requirement: The event page shows one event with in-page sections

`/legendary-events/:eventId` SHALL render the event named by `:eventId` (the catalog `lres` id, a unit snowprint id such as `astarLysander`) as one page with a tab strip of six tabs in this order: **Overview**, **Teams**, **Progress**, **Plan**, the **run tab** and **Leaderboards**, on desktop and mobile alike; the strip scrolls sideways when it does not fit. The run tab SHALL be named "Current run" while the event is active, "Next run" while it is upcoming and "Last run" once it is archived. The default tab SHALL be the run tab while the event is active, and Overview otherwise. The page title is the event unit's localized name; the page header's one-line description carries the run date and countdown ("Starts Dec 13 · in 5 days", "Ends … · in …" while active; the lifecycle words once archived or not announced), so it stays visible whichever tab is open. The page SHALL NOT render a header block of its own: one **action row** sits above the tabs, with an "About estimates" info button at the left (the note that estimates compare raw power only) and, at the right, the plan wizard button and one **More actions** menu holding Share image (once there is progress or a team to show) and the event's linked projects ("Go to Projects" while none is linked). An unknown `:eventId` SHALL replace the route with `/legendary-events`. The old `/events/legendary-events/:eventId` route SHALL NOT exist and SHALL NOT redirect.

- **Overview** shows the Teams overview (see "The Overview tab summarises the event"), the lane summary, the plan notes, then the Run status card.
- **Teams** shows the Event board (see "The Teams tab shows an Event board of the shown lanes").
- **Progress** shows the shown lanes' Synced progress grids (see `legendary-event-synced-progress`).
- **Leaderboards** shows one Eligibility leaderboard (specified in `legendary-event-eligibility`): the cross-lane leaderboard over the shown lanes when two or three are shown, and the lane's own leaderboard (with its objective icons and estimated clears) when one is.
- **Plan** shows, in order, the collapsible Run forecast (see `legendary-event-run-forecast`), every lane's Upgrade impact section, each naming its lane (see `legendary-event-upgrade-impact`), and the Token plan, open by default (see `legendary-event-token-plan`). While the event has no teams Plan SHALL instead show one empty state ("No teams yet"): where the action row offers Plan this event it says to plan the event and repeats no action; elsewhere (archived, or the plan unavailable) it reads "No teams were planned for this event." Plan shows no lane selection and no Battles section: a battle's details open in the battle info dialog (see `legendary-event-battle-preview`).
- **The run tab** shows, in order, the Next token card with the tokens up next (see `legendary-event-token-plan`), a one-line **run status** (tokens and points from the last sync, the Inputs button and a "Run status" button that selects Overview, where the full card is) and the Last run card (see `legendary-event-run-history`). Each figure has one home: the full Run status card shows only on Overview.

The Teams, Progress and Leaderboards tabs' lane blocks (the Event board's columns, the progress grids and the leaderboard) SHALL follow one **lane selection** for the page, remembered per browser and shown above the blocks: on desktop a segmented control with a toggle per lane, pressed (with a check) while it shows, shows one, two or all three lanes (all three by default; pressing the last shown lane leaves it shown), and below 768px an Alpha / Beta / Gamma segmented single choice shows one lane at a time (the first selected lane).

The selected tab SHALL be the last path segment of the event page (`/legendary-events/:eventId/overview`, `/teams`, `/progress`, `/plan`, `/run`, `/leaderboards`); the bare event path shows the default tab. An unrecognized segment SHALL show the default tab. Old `?tab=` links carry no redirect and open the default tab. Selecting a tab SHALL write its segment as a new history entry (marked as an in-page navigation, so the page keeps its scroll), so Back returns to the previously selected tab, and SHALL keep the query string; showing the tab already selected (a jump within it) SHALL replace the entry instead. The segment is not carried to another event, so the tab resets to that event's default on navigation to another event, and it survives a reload of the same event. On mobile the tab strip SHALL stay fixed below the app header while the page scrolls, so a tab can be switched from any scroll position. On desktop the strip scrolls with the page.

#### Scenario: Known active event renders on Current run

- **WHEN** a signed-in user opens `/legendary-events/astarLysander` while Lysander is active
- **THEN** the page title is Lysander's localized name, its description reads "Ends <date> · in <countdown>", the strip reads Overview, Teams, Progress, Plan, Current run, Leaderboards, Current run is selected, the run status line renders in it, and the progress grids of all three lanes render on Progress

#### Scenario: Upcoming and archived events open on Overview

- **WHEN** a user opens an upcoming event's page, or an archived one's
- **THEN** Overview is selected and the run tab reads "Next run", or "Last run"

#### Scenario: Unknown event id

- **WHEN** a user opens `/legendary-events/notAnEvent`
- **THEN** the route is replaced with `/legendary-events` and the hub renders

#### Scenario: Plan tab order

- **GIVEN** the event has a team
- **WHEN** the user selects Plan with only Beta shown on the other tabs
- **THEN** the page shows no lane selection, the Run forecast, Alpha's, Beta's and Gamma's Upgrade impact, then the Token plan, and no Battles section

#### Scenario: Plan without teams

- **GIVEN** the event has no teams
- **WHEN** the user selects Plan
- **THEN** Plan shows only the "No plan yet" empty state, whose **Plan this event** button opens the plan wizard, and Plan this event stays in the action row above the tabs

#### Scenario: Shown lanes carry over between tabs and visits

- **GIVEN** the user switched Beta off on desktop
- **WHEN** they select Teams, then reload the page
- **THEN** the Event board and, after the reload, the Progress tab's grids show Alpha and Gamma only

#### Scenario: Mobile shows one lane at a time

- **WHEN** the page renders below 768px
- **THEN** each lane block shows one lane, picked with Alpha, Beta, Gamma, and picking Beta shows Beta's blocks on every tab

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

The Run status section SHALL show, from the synced `lre-progress` entry whose `id` equals the event id: "Event N of 3" from `currentEventRun` (omitted when null); tokens `current/max` with "next token in …", counted down from the instant the chunk was observed plus `nextTokenInSeconds` and read as "next token ready" once that instant has passed (omitted when the bucket is null or full); `currentPoints`; `currentCurrency`, labelled as currency in hand ("120 currency in hand"); claimed chests as `currentClaimedChestIndex` (read as a count of chests opened, and -1 when the API omits the field, which reads as 0), capped at the chests the shards account for while the event unit is not in the synced roster (the same count the Reward outlook uses); `currentShards`; and the next points milestone: the first entry of the event's own `rewards.pointsMilestones` (from its `lres` record) whose `cumulativePoints` exceeds `currentPoints`, as "Milestone M · N points to go · +E currency", or "No milestones left" when no such entry exists or the event's record is unavailable. It SHALL show the run timing from the lifecycle. It SHALL NOT show when the player data was last synced, and SHALL NOT offer its own sync control. Rows and figures SHALL be labelled by icons rather than words, each icon carrying its word as alt text: points, chests, shards, blackstone and the event's currency, whose icon is the featured faction's Hero Release currency from the datamine (Adeptus Astartes uses its requisition icon; a generic coin when the faction has none). A star target ("4 stars") SHALL show as the shared compact progression icon. The end-of-run column SHALL fit one row per figure (the number and its gain); the currency the run earns and what is left after opening chests, and the note on goals counted from a linked project, SHALL sit in an "i" info popover by the column heading. It SHALL carry the Inputs button (see `legendary-event-run-inputs`) and, on Overview, the Reward outlook (see `legendary-event-reward-projection`). With a synced entry the synced values and the current run's forecast share one table (see `legendary-event-run-forecast`), and Overview's outlook is the compact one. When the chunk has no entry for the event it SHALL show a "no synced progress for this event yet" body, the run timing, the Inputs button and the outlook computed from zero.

Assumptions:

- Each event carries its own reward ladder in `rewards`; ladders may differ between events. `pointsMilestones` is ordered by `cumulativePoints` ascending.
- Tokens and regeneration come from the sync, never computed locally.

#### Scenario: Populated run status

- **GIVEN** Lysander's synced entry has `currentEventRun` 1, tokens `{ current: 3, max: 12, nextTokenInSeconds: 5400 }`, `currentPoints` 3410, `currentCurrency` 120, `currentClaimedChestIndex` 4, `currentShards` 125, and the first milestone above 3,410 in Lysander's `rewards.pointsMilestones` is `{ milestone: 14, cumulativePoints: 3500, engramPayout: 60 }`
- **WHEN** the section renders
- **AND** the chunk was observed at the current instant
- **THEN** it shows "Event 1 of 3", "3/12 tokens, next in 1 hr 30 min", "3,410 points", "120 currency in hand", "4 chests claimed", "125 shards", and "Milestone 14 · 90 points to go · +60 currency"

#### Scenario: Next-token countdown advances between syncs

- **GIVEN** the same entry, observed 2 hours before the current instant
- **WHEN** the section renders
- **THEN** it shows "3/12 tokens, next token ready"

#### Scenario: Event not in the synced chunk

- **GIVEN** the synced `lre-progress` array has no entry for `votanUthar`
- **WHEN** Uthar's run status renders
- **THEN** it shows the run timing, the "no synced progress for this event yet" body, the Inputs button and the outlook with a "No synced progress yet" note

#### Scenario: Last-synced age

- **GIVEN** the player-data manifest `syncedAt` is 25 minutes before now
- **WHEN** the section renders
- **THEN** it shows no sync time and no sync button inside the section

#### Scenario: End-of-run extras in the info popover

- **GIVEN** a synced Lysander entry and a project with goals targeting the event
- **WHEN** the user opens the "i" by the end-of-run column
- **THEN** the popover names the currency the run earns and what is left after the chests, and the goals counted with an Open project link, and the column itself shows one row per figure

#### Scenario: Ladder is per event

- **GIVEN** Uthar's ladder has 54 chests and Lysander's 60
- **WHEN** each event's run status renders
- **THEN** each card's milestone line and outlook read that event's own ladder

### Requirement: The Events pages have Joyride tours

The hub SHALL have a page tour with steps for the Active group (or the no-event empty state) and one upcoming row (the first of Up next, else of Not announced yet), on desktop and mobile. The event page SHALL have a page tour that targets, in order, on Overview the tab strip, the lane summary and the Run status card; on Teams the Event board and the first shown lane's Teams section (which holds its Create team button); on Progress the progress grid; on Plan the Token plan header and the Upgrade impact header (see `legendary-event-upgrade-impact`), both left out while Plan shows its no-teams empty state; on the run tab the Next token card, the run status line's Run inputs button and the Last run card when it renders (see `legendary-event-run-history`); and on Leaderboards the Eligibility leaderboard (cross-lane, or the lane's own with one lane shown); the same steps on desktop and mobile. Each step SHALL first open its tab, so stepping back across tabs shows the right one. The Next token step SHALL target the card in whichever state it renders (token or empty state). Every step's tooltip SHALL lie fully inside the viewport when it shows; a tall target such as an expanded Token plan is highlighted by its header, not its whole list. Step titles and content SHALL be localized in en/de/es/fr.

#### Scenario: Event page tour on desktop

- **WHEN** the page tour starts on `/legendary-events/astarLysander` at or above 768px
- **THEN** steps highlight the tab strip, the lane summary and Run status, then the Event board and the first Teams section, then the progress grid, then the Token plan header and the Upgrade impact header (when the event has teams), then the Next token card, Run inputs and Last run (when the card renders), then the Eligibility leaderboard, each on its tab and visible when its step shows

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

### Requirement: The Teams tab shows an Event board of the shown lanes

The Teams tab SHALL show, after the lane selection, an Event board headed **Teams**, with a **Leaderboards** button at the right of the heading that selects the Leaderboards tab, laid out like V1's Teams tab: one column per shown lane in lane order, laid out by the board's own width rather than the screen's: lanes share a row only when each has room for its five objective columns (about 31rem each: two a row from 64rem of board width, three from 96rem), and stack below that, so no objective column is clipped (a 1440px screen with the sidebar shows two lanes a row, then the third). Each column SHALL show its name, then its allowed-units rule as the shared allowed factions chip (the factions of the units the lane allows, the rule as its note; the rule as text when the lane allows no known unit), and its overview figures (see "Lane overview section"), a unit table, then the lane's Teams section with its team cards, Create team and Suggest teams (see `legendary-event-teams`), so a lane's teams are edited in place. The unit table SHALL have one column per objective in objective order, headed by its icon, label, points and "cleared / battles" from synced progress (omitted while progress is unavailable), listing every unit the lane allows that satisfies it: owned units first by power, strongest first, then units the player does not own, marked "Locked"; a dashed line SHALL follow the fifth unit. Pressing objective headings SHALL select them: the selected objectives merge into one leading column listing the units that satisfy all of them, until the selection is cleared. Every unit SHALL show as a unit chip (see the unit chip requirement), in the unit table and on the team cards alike; no chip SHALL show stars, which appear only in the unit details. Once teams have loaded, an objective no saved team covers SHALL be marked "No team". Activating a unit SHALL open the page's team editor on a new team starting with that unit and the column's objectives; a unit SHALL show a "+" on hover and keyboard focus to say so. Each column SHALL list its best seven units (the dashed team line still under the fifth) by default, on every screen size; the lane's **Units** control picks Hidden, Best 7 or All N (see "Event board unit lists collapse"). On a phone (below 768px) the unit table SHALL NOT scroll vertically inside the page. The unit table scrolls in both directions inside its box; its heading row SHALL stay at the top and span every column, moving sideways with the columns when they are wider than the box.

The Teams tab SHALL NOT show a leaderboard; the Eligibility leaderboard is on the Leaderboards tab.

#### Scenario: Board shows the shown lanes

- **GIVEN** Alpha and Beta each have one saved team and all three lanes are shown
- **WHEN** the user opens the Teams tab
- **THEN** the board is headed Teams with a Leaderboards button, and shows three lane columns with their figures and objectives, one team card in Alpha and in Beta, Gamma's empty state, and no leaderboard; the Leaderboards button opens the Leaderboards tab with the cross-lane leaderboard

#### Scenario: Uncovered objective

- **GIVEN** no saved Alpha team covers Alpha's second objective
- **WHEN** the Event board renders
- **THEN** that objective is marked "No team"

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

#### Scenario: Stars only in the details

- **GIVEN** the user owns `templHelbrecht` at Legendary with 4 red stars, and a saved Alpha team includes him
- **WHEN** the Event board renders
- **THEN** neither his chip on the team card nor his chip in Alpha's unit table shows stars, and his details show four red stars
