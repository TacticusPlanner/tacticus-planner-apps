## MODIFIED Requirements

### Requirement: The event page shows one event with in-page sections

`/legendary-events/:eventId` SHALL render the event named by `:eventId` (the catalog `lres` id, a unit snowprint id such as `astarLysander`) as one page with a tab strip of four tabs in this order: **Overview**, **Teams**, **Plan** and the **run tab**, on desktop and mobile alike; the strip scrolls sideways when it does not fit. The run tab SHALL be named "Current run" while the event is active, "Next run" while it is upcoming and "Last run" once it is archived. The default tab SHALL be the run tab while the event is active, and Overview otherwise. The page title is the event unit's localized name; the page header's one-line description carries the run date and countdown ("Starts Dec 13 · in 5 days", "Ends … · in …" while active; the lifecycle words once archived or not announced), so it stays visible whichever tab is open. The page SHALL NOT render a header block of its own: one **action row** sits above the tabs, with an "About estimates" info button at the left (the note that estimates compare raw power only) and, at the right, the plan wizard button and one **More actions** menu holding Share image (once there is progress or a team to show) and the event's linked projects ("Go to Projects" while none is linked). An unknown `:eventId` SHALL replace the route with `/legendary-events`. The old `/events/legendary-events/:eventId` route SHALL NOT exist and SHALL NOT redirect.

- **Overview** shows the Teams overview (see "The Overview tab summarises the event"), the lane summary, the plan notes, then the Run status card.
- **Teams** shows the Event board, then one Eligibility leaderboard (see "The Teams tab shows an Event board of the shown lanes").
- **Plan** shows, in order, the collapsible Run forecast (see `legendary-event-run-forecast`), every lane's Upgrade impact section, each naming its lane (see `legendary-event-upgrade-impact`), and the Token plan, open by default (see `legendary-event-token-plan`). While the event has no teams Plan SHALL instead show one empty state ("No teams yet"): where the action row offers Plan this event it says to plan the event and repeats no action; elsewhere (archived, or the plan unavailable) it reads "No teams were planned for this event." Plan shows no lane selection and no Battles section: a battle's details open in the battle info dialog (see `legendary-event-battle-preview`).
- **The run tab** shows, in order, the Next token card with the tokens up next (see `legendary-event-token-plan`), a one-line **run status** (tokens and points from the last sync, the Inputs button and a "Run status" button that selects Overview, where the full card is), the shown lanes' Synced progress grids and the Last run card (see `legendary-event-run-history`). Each figure has one home: the full Run status card shows only on Overview.

The Teams and run tabs' lane blocks (the Event board's columns, the leaderboard and the progress grids) SHALL follow one **lane selection** for the page, remembered per browser and shown above the blocks: on desktop a segmented control with a toggle per lane, pressed (with a check) while it shows, shows one, two or all three lanes (all three by default; pressing the last shown lane leaves it shown), and below 768px an Alpha / Beta / Gamma segmented single choice shows one lane at a time (the first selected lane).

The selected tab SHALL be the last path segment of the event page (`/legendary-events/:eventId/overview`, `/teams`, `/plan`, `/run`); the bare event path shows the default tab. An unrecognized segment SHALL show the default tab. Old `?tab=` links carry no redirect and open the default tab. Selecting a tab SHALL write its segment by replacing the current history entry, so Back leaves the event page, and SHALL keep the query string. The segment is not carried to another event, so the tab resets to that event's default on navigation to another event, and it survives a reload of the same event. On mobile the tab strip SHALL stay fixed below the app header while the page scrolls, so a tab can be switched from any scroll position. On desktop the strip scrolls with the page.

#### Scenario: Known active event renders on Current run

- **WHEN** a signed-in user opens `/legendary-events/astarLysander` while Lysander is active
- **THEN** the page title is Lysander's localized name, its description reads "Ends <date> · in <countdown>", the strip reads Overview, Teams, Plan, Current run, Current run is selected, and the run status line and the progress grids of all three lanes render in it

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
- **THEN** the Event board and, after the reload, the run tab's progress grids show Alpha and Gamma only

#### Scenario: Mobile shows one lane at a time

- **WHEN** the page renders below 768px
- **THEN** each lane block shows one lane, picked with Alpha, Beta, Gamma, and picking Beta shows Beta's blocks on every tab

#### Scenario: Mobile keeps the strip in reach

- **WHEN** the page renders below 768px and the user scrolls to the bottom of Beta's progress grid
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

#### Scenario: Switching tabs adds no history entry

- **GIVEN** the user arrived at Lysander's page from `/legendary-events`
- **WHEN** they select Teams, then Plan, then press Back
- **THEN** the hub renders

### Requirement: The Events pages have Joyride tours

The hub SHALL have a page tour with steps for the Active group (or the no-event empty state) and one upcoming row (the first of Up next, else of Not announced yet), on desktop and mobile. The event page SHALL have a page tour that targets, in order, on Overview the tab strip, the lane summary and the Run status card; on Teams the Event board, the first shown lane's Teams section (which holds its Create team button) and the Eligibility leaderboard (cross-lane, or the lane's own with one lane shown); on Plan the Token plan header and the Upgrade impact header (see `legendary-event-upgrade-impact`), both left out while Plan shows its no-teams empty state; and on the run tab the Next token card, the run status line's Run inputs button, the progress grid and the Last run card when it renders (see `legendary-event-run-history`); the same steps on desktop and mobile. Each step SHALL first open its tab, so stepping back across tabs shows the right one. The Next token step SHALL target the card in whichever state it renders (token or empty state). Every step's tooltip SHALL lie fully inside the viewport when it shows; a tall target such as an expanded Token plan is highlighted by its header, not its whole list. Step titles and content SHALL be localized in en/de/es/fr.

#### Scenario: Event page tour on desktop

- **WHEN** the page tour starts on `/legendary-events/astarLysander` at or above 768px
- **THEN** steps highlight the tab strip, the lane summary and Run status, then the Event board, the first Teams section and the Eligibility leaderboard, then the Token plan header and the Upgrade impact header (when the event has teams), then the Next token card, Run inputs, the progress grid and Last run (when the card renders), each on its tab and visible when its step shows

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
- **THEN** it goes from the Eligibility leaderboard straight to the Next token card

### Requirement: The Overview tab summarises the event

The Overview tab SHALL show, in order, a **Teams overview** (see "The Overview Teams overview summarises each lane's teams"), the **lane summary**, the plan notes when the plan is available, then the **Run status card** (its one home; the run tab has a one-line run status) with, unless the event is archived, a **Go to current run** button ("Go to next run" while upcoming) that selects the run tab, on every screen size. The lane summary SHALL have one row per lane whose first line carries the lane's name, its earned points of its maximum ("3,622 / 9,000") and that share as a whole percentage rounded down ("40%"), and the count of fully cleared battles ("7 fully cleared", a battle counting when all six of its cells are cleared) only when at least one battle is; then a full-width bar, and an **objectives line** with one column per lane objective in the lane's objective order, five to a row on every screen size (the objective's icon and "cleared/battles" above a bar where cleared is the number of the lane's battles whose synced progress has that objective cleared, in the same accent colour as the lane bar), with a **Now / Roster potential** control (see "The lane summary previews the roster potential"). The plan notes' heading SHALL carry an info button holding what the notes are for, with no description line under the heading. The notes are a planner-only input, so they SHALL save as they are typed (shortly after the last keystroke, on leaving the field and on leaving the page) with a Saving / Saved line and no Save or Discard buttons; a failed save says the notes were not saved. The Eligibility leaderboard is on Teams only, on every screen size. Activating a lane summary row SHALL select the run tab with that lane shown (added to the shown lanes on desktop, picked on mobile) and scroll the page so that lane's Synced progress grid is at the top of the viewport (below the sticky strip on mobile). When the synced progress read failed the lane summary SHALL show "synced data unavailable" in place of the figures and the objectives line; when the event has no synced entry it SHALL show 0 of the maximum for each lane and 0 of the battle count for each objective.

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
- **THEN** Current run shows, top to bottom, the Next token card with the tokens up next, the run status line and the progress grids, and Plan shows the Run forecast (collapsed), then the Token plan (open)

## ADDED Requirements

### Requirement: The Overview Teams overview summarises each lane's teams

The Teams overview (signed in; hidden while the plan failed to load, a skeleton while it loads) SHALL have one row per lane (Alpha, Beta, Gamma) with the lane's name, its saved team count and how many battles those teams still have points to earn in ("2 teams · 6 battles to clear": a battle counts when a complete team's depth, manual or estimated, is past it and it still holds points for that team: defeat-all, an objective the team covers, or kill score or high score short of the synced progress; "nothing left to clear" when none does), "No teams yet" when the lane has none. While the lane's roster potential is ready the row SHALL name the **strongest objective** and the **weakest objective**: the ones with the highest and the lowest roster potential depth (the first in catalog order on a tie), each on its own line marked by a rising or falling trend icon (named "Strongest objective" / "Weakest objective" for assistive technology) with the objective's icon, "<objective> · up to battle D" ("can't clear battle 1 yet" at depth 0); when every objective reaches the same depth one line reads "Every objective up to battle D" instead. With a synced roster the row SHALL end with one column per objective in catalog order, five to a row on every screen size, laid out as the lane summary's objectives line so the columns line up: the objective's icon centred over, in place of the bar, a column-wide chip with the number of owned characters the lane allows that satisfy it, showing the rank icon of, and shaded in the rank colour of, the rounded average rank of the strongest seven of them as the Event board orders them (no icon or shading when none is owned). Each chip SHALL be its own button (not part of the row's jump) that opens a popover with the objective, an explanation of the count and the average rank, and those strongest seven characters as the Event board's unit chips, one per row. Activating a Teams overview row SHALL select Teams with that lane shown and scroll its Teams section into view.

#### Scenario: Teams overview counts

- **GIVEN** Alpha has no synced progress and two saved teams, one with a manual depth of 6 and one without a depth or an estimate, and Gamma has none
- **WHEN** Overview renders signed in
- **THEN** the Alpha row reads "2 teams · 6 battles to clear" and the Gamma row reads "No teams yet"

#### Scenario: Teams overview strongest and weakest objectives and roster per objective

- **GIVEN** Alpha's roster potential reaches its five objectives to battles 14, 3, 9, 3 and 12, and nine owned allowed characters satisfy the first objective, the strongest seven at Diamond 1 three times and Gold 1 four times
- **WHEN** Overview renders
- **THEN** the Alpha row's strongest line reads "<first objective> · up to battle 14", its weakest line reads "<second objective> · up to battle 3", and its first objective column shows a chip "9" with the Gold 2 rank icon and Gold shading
- **WHEN** the user activates that chip
- **THEN** a popover explains the count and the average rank and lists those seven characters, and Teams is not opened

#### Scenario: Teams overview jumps to the lane's teams

- **WHEN** the user activates the Beta Teams overview row
- **THEN** Teams becomes selected with Beta shown and Beta's Teams section is scrolled into view

### Requirement: The lane summary previews the roster potential

A **Now / Roster potential** segmented control beside the lane summary heading SHALL switch the whole card: Roster potential (offered once any lane's roster potential is ready, otherwise disabled with the reason) shows each lane whose potential is ready with its points as the earned points plus the potential's points left (capped at the maximum) the gain over the synced points in brackets ("(+1,745)") and that percentage, a part of each bar in a second colour from the earned share to that share, and each objective counting the battles cleared or within a saved team's or the roster's reach with its gain in brackets beside its bar ("(+7)"); a lane whose potential is not ready keeps its synced figures.

#### Scenario: Roster potential preview

- **GIVEN** Alpha has 4,977 of 9,000 earned and its roster potential has 2,000 points left and reaches the first objective in battles 1 to 14
- **WHEN** the user picks Roster potential
- **THEN** the Alpha row reads "6,977 / 9,000" and "77%", "(+2,000)", its bar is in the lane colour to about 55% and in the potential colour to about 78%, and its first objective reads "14 / 18 (+3)"
