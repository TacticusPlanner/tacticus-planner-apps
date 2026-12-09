## MODIFIED Requirements

### Requirement: The event page shows one event with in-page sections

`/legendary-events/:eventId` SHALL render the event named by `:eventId` (the catalog `lres` id, a unit snowprint id such as `astarLysander`) as one page with a tab strip of four tabs in this order: **Overview**, **Teams**, **Plan** and the **run tab**, on desktop and mobile alike; the strip scrolls sideways when it does not fit. The run tab SHALL be named "Current run" while the event is active, "Next run" while it is upcoming and "Last run" once it is archived. The default tab SHALL be the run tab while the event is active, and Overview otherwise. The page title is the event unit's localized name; the page header's one-line description carries the run date and countdown ("Starts Dec 13 · in 5 days", "Ends … · in …" while active; the lifecycle words once archived or not announced), so it stays visible whichever tab is open. The page SHALL NOT render a header block of its own: one **action row** sits above the tabs, with an "About estimates" info button at the left (the note that estimates compare raw power only) and, at the right, the plan wizard button and one **More actions** menu holding Share image (once there is progress or a team to show) and the event's linked projects ("Go to Projects" while none is linked). An unknown `:eventId` SHALL replace the route with `/legendary-events`. The old `/events/legendary-events/:eventId` route SHALL NOT exist and SHALL NOT redirect.

- **Overview** shows the Teams overview (see "The Overview tab summarises the event"), the lane summary, the plan notes, then the Run status card.
- **Teams** shows the Event board, then one Eligibility leaderboard (see "The Teams tab shows an Event board of the shown lanes").
- **Plan** shows, in order, the collapsible Run forecast (see `legendary-event-run-forecast`), every lane's Upgrade impact section, each naming its lane (see `legendary-event-upgrade-impact`), and the Token plan, open by default (see `legendary-event-token-plan`). While the event has no teams Plan SHALL instead show one empty state ("No teams yet"): where the action row offers Plan this event it says to plan the event and repeats no action; elsewhere (archived, or the plan unavailable) it reads "No teams were planned for this event." Plan shows no lane selection and no Battles section: a battle's details open in the battle info dialog (see `legendary-event-battle-preview`).
- **The run tab** shows, in order, the Next token card with the tokens up next (see `legendary-event-token-plan`), a one-line **run status** (tokens and points from the last sync, the Inputs button and a "Run status" button that selects Overview, where the full card is), the shown lanes' Synced progress grids and the Last run card (see `legendary-event-run-history`). Each figure has one home: the full Run status card shows only on Overview.

The Teams and run tabs' lane blocks (the Event board's columns, the leaderboard and the progress grids) SHALL follow one **lane selection** for the page, remembered per browser and shown above the blocks: on desktop a segmented control with a toggle per lane, pressed (with a check) while it shows, shows one, two or all three lanes (all three by default; pressing the last shown lane leaves it shown), and below 768px an Alpha / Beta / Gamma segmented single choice shows one lane at a time (the first selected lane).

The selected tab SHALL be the last path segment of the event page (`/legendary-events/:eventId/overview`, `/teams`, `/plan`, `/run`); the bare event path shows the default tab. An unrecognized segment SHALL show the default tab. Old `?tab=` links carry no redirect and open the default tab. Selecting a tab SHALL write its segment as a new history entry (marked as an in-page navigation, so the page keeps its scroll), so Back returns to the previously selected tab, and SHALL keep the query string; showing the tab already selected (a jump within it) SHALL replace the entry instead. The segment is not carried to another event, so the tab resets to that event's default on navigation to another event, and it survives a reload of the same event. On mobile the tab strip SHALL stay fixed below the app header while the page scrolls, so a tab can be switched from any scroll position. On desktop the strip scrolls with the page.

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

#### Scenario: Back returns to the previous tab

- **GIVEN** the user arrived at Lysander's page from `/legendary-events`
- **WHEN** they select Teams, then Plan, then press Back
- **THEN** Lysander's Teams tab is shown, and a second Back returns to the tab the page opened on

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
