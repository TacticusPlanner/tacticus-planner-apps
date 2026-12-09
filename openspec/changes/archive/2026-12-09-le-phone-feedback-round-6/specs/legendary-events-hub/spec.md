## MODIFIED Requirements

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

The Run status section SHALL show, from the synced `lre-progress` entry whose `id` equals the event id: "Event N of 3" from `currentEventRun` (omitted when null); tokens `current/max` with "next token in …", counted down from the instant the chunk was observed plus `nextTokenInSeconds` and read as "next token ready" once that instant has passed (omitted when the bucket is null or full); `currentPoints`; `currentShards`; and the next points milestone: the first entry of the event's own `rewards.pointsMilestones` (from its `lres` record) whose `cumulativePoints` exceeds `currentPoints`, as "Milestone M · N points to go · +E currency", or "No milestones left" when no such entry exists or the event's record is unavailable. It SHALL show the run timing from the lifecycle. It SHALL NOT show when the player data was last synced, and SHALL NOT offer its own sync control. Rows and figures SHALL be labelled by icons rather than words, each icon carrying its word as alt text: points, chests, shards, blackstone and the event's currency, whose icon is the featured faction's Hero Release currency from the datamine (Adeptus Astartes uses its requisition icon; a generic coin when the faction has none). A star target ("4 stars") SHALL show as the shared compact progression icon. Points and shards SHALL show as two tiles side by side, each with its synced number large and, with a forecast, "→ <end of run> +gain" under it, under one caption "Now → End of run R"; the card SHALL NOT show the currency in hand or the chests claimed as figures of their own (`currentCurrency` and `currentClaimedChestIndex`, read as a count of chests opened and -1 when the API omits the field, which reads as 0, capped at the chests the shards account for while the event unit is not in the synced roster, still feed the forecast and the Reward outlook). The currency the run earns and what is left after opening chests, and the note on goals counted from a linked project, SHALL sit in an "i" info popover by the caption. It SHALL carry the Inputs button (see `legendary-event-run-inputs`) and, on Overview, the Reward outlook (see `legendary-event-reward-projection`). With a synced entry the synced values and the current run's forecast share the tiles (see `legendary-event-run-forecast`), and Overview's outlook is the compact one. When the chunk has no entry for the event it SHALL show a "no synced progress for this event yet" body, the run timing, the Inputs button and the outlook computed from zero.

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

#### Scenario: Ladder is per event

- **GIVEN** Uthar's ladder has 54 chests and Lysander's 60
- **WHEN** each event's run status renders
- **THEN** each card's milestone line and outlook read that event's own ladder

### Requirement: Lane overview section

Each Event board lane column SHALL show on its title row the lane's name, its allowed factions chip and its battle count ("18 battles") as an underlined link that opens the battle info dialog (see `legendary-event-battle-preview`), and under it the roster potential line (`legendary-event-roster-potential`). The column SHALL NOT show the lane's kill points per battle: each battle's details show them (see `legendary-event-battle-preview`). The lane's objectives with their scores are the column's unit-table headings. A collapsed "how points work" disclosure under the board SHALL explain kill points, objective scores, defeat-all and high-score points in one paragraph. Each battle's points SHALL remain available through the roster potential map's column label and tooltip.

#### Scenario: Lane column figures

- **WHEN** Lysander's Event board renders
- **THEN** the Alpha column's title row shows "Alpha", its allowed factions chip and "18 battles" as a link, then "Roster potential: up to battle D", no kill points line, and five objective headings (Eviscerate 75, Suppressive Fire 95, Flying 80, Min 5 hits 85, No Resilient 40); the disclosure under the board is collapsed
- **WHEN** the user presses "18 battles"
- **THEN** the battle info dialog opens at Alpha's first battle that isn't fully cleared

### Requirement: The Overview tab summarises the event

The Overview tab SHALL show, in order, a **Teams overview** (see "The Overview Teams overview summarises each lane's teams"), the **lane summary**, the plan notes when the plan is available, then the **Run status card** (its one home; the run tab has a one-line run status) with, unless the event is archived, a **Go to current run** button ("Go to next run" while upcoming) that selects the run tab, on every screen size. The lane summary SHALL have one row per lane whose first line carries the lane's name, its earned points of its maximum ("3,622 / 9,000") and that share as a whole percentage rounded down ("40%"), and the count of fully cleared battles ("7 fully cleared", a battle counting when all six of its cells are cleared) only when at least one battle is; then a full-width bar, and an **objectives line** with one column per lane objective in the lane's objective order, five to a row on every screen size (the objective's icon and "cleared/battles" above a bar where cleared is the number of the lane's battles whose synced progress has that objective cleared, in the same accent colour as the lane bar), with a **Now / Roster potential** control (see "The lane summary previews the roster potential"). The plan notes' heading SHALL carry an info button holding what the notes are for, with no description line under the heading, and a **Go to Plan** button that selects the Plan tab, which the same notes head. The notes are a planner-only input, so they SHALL save as they are typed (shortly after the last keystroke, on leaving the field and on leaving the page) with a Saving / Saved line and no Save or Discard buttons; a failed save says the notes were not saved. The Eligibility leaderboard is on Teams only, on every screen size. Activating a lane summary row SHALL select the run tab with that lane shown (added to the shown lanes on desktop, picked on mobile) and scroll the page so that lane's Synced progress grid is at the top of the viewport (below the sticky strip on mobile). When the synced progress read failed the lane summary SHALL show "synced data unavailable" in place of the figures and the objectives line; when the event has no synced entry it SHALL show 0 of the maximum for each lane and 0 of the battle count for each objective.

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
- **THEN** Current run shows, top to bottom, the Next token card with the tokens up next, the run status line and the progress grids, and Plan shows the Run forecast (collapsed), then the Token plan (open)

### Requirement: The Teams tab shows an Event board of the shown lanes

The Teams tab SHALL show, after the lane selection, an Event board headed **Teams**, with a **Leaderboards** button at the right of the heading that selects the Leaderboards tab, laid out like V1's Teams tab: one column per shown lane in lane order, laid out by the board's own width rather than the screen's: lanes share a row only when each has room for its five objective columns of at least 8rem (about 41rem each: two a row from 84rem of board width, three from 127rem), and stack below that, so no objective column is clipped and every tile keeps room for its name (a 1440px screen with the sidebar shows one lane a row). Each column SHALL show its name, then its allowed-units rule as the shared allowed factions chip (the factions of the units the lane allows, the rule as its note; the rule as text when the lane allows no known unit) and its battle count on one title row, then its overview figures (see "Lane overview section"), a unit table, then the lane's Teams section with its team cards, Create team and Suggest teams (see `legendary-event-teams`), so a lane's teams are edited in place. The unit table SHALL have one column per objective in objective order, headed in two short lines: its icon and points, then "cleared/battles" from synced progress (omitted while progress is unavailable) and its label, cut with an ellipsis, listing every unit the lane allows that satisfies it: owned units first by power, strongest first, then units the player does not own, marked "Locked"; a dashed line SHALL follow the fifth unit. Pressing objective headings SHALL select them: the selected objectives merge into one leading column listing the units that satisfy all of them, until the selection is cleared. Pressing a unit SHALL do what pressing its column does: in an unselected column it selects that column's objective; in the selected (merged) column it clears the selection. While any objective is selected a toolbar above the table SHALL show a **Team for N objectives** button, which opens the page's team editor on a new team with the selected objectives and no members, and an icon button that clears the selection. Every unit SHALL show as a unit chip (see the unit chip requirement), in the unit table and on the team cards alike; no chip SHALL show stars, which appear only in the unit details. Once teams have loaded, an objective no saved team covers SHALL be marked "No team" (a dashed heading edge and a red dot by its points, "No team" for assistive technology) only when one of the lane's Suggest teams proposals (the ones Suggest teams offers with its default options, see `legendary-event-team-suggestions`) covers it; an objective no proposal covers SHALL show no mark, as no team the roster can build would cover it. Each column SHALL list its best seven units (the dashed team line still under the fifth) by default, on every screen size; buttons at the end of the list show more or fewer (see "Event board unit lists collapse"). On a phone (below 768px) the unit table SHALL NOT scroll vertically inside the page. The unit table scrolls in both directions inside its box; its heading row SHALL stay at the top and span every column, moving sideways with the columns when they are wider than the box.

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

#### Scenario: Stars only in the details

- **GIVEN** the user owns `templHelbrecht` at Legendary with 4 red stars, and a saved Alpha team includes him
- **WHEN** the Event board renders
- **THEN** neither his chip on the team card nor his chip in Alpha's unit table shows stars, and his details show four red stars

### Requirement: A unit chip shows a unit's name, ascension, rank and abilities

A unit chip on the event page SHALL show:

- **The unit's display name** (the localized name the rest of the app shows, e.g. "Helbrecht"), on one line, cut with an ellipsis when it doesn't fit and never wrapped.
  - **Beside the portrait** (a row, with the ability levels side by side under the name), **under the portrait** or **across the top**, above the portrait. Every chip in one place SHALL use the same layout:
    - **The unit table** (and the Teams overview's top-seven popover): a V1-style **tile**: square-edged, on the rank colour (stronger than the chips' shading), a 32px portrait with its rarity badge, a 24px rank icon, then the name with the ability levels side by side under it.
    - **Team cards:** a **card**, five across the team card (six with the reserve): the portrait with its rank icon at its lower corner, then the name, then the ability levels side by side, centred, shaded in the rank colour as the tile is; each part still follows the unit tile view.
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

### Requirement: Event board unit lists collapse

Each Event board lane SHALL let the player collapse its unit table to the objective headings ("minimize all the characters listed in an LRE track", December 2026 survey) with buttons at the end of the list, under the table: while the lane lists units, **Show all** (offered only when a column has more than seven units; **Show best 7** once all show) and **Collapse** (the lane lists no units); while it is collapsed, **Expand** (back to the best seven). The lane SHALL NOT show a Units control above the table. Under the listed units one more row SHALL show, per column, **+N**: the units the column leaves hidden (all of them while collapsed, those past the seventh under the best seven, none once all show; the row is left out when nothing is hidden). Pressing a +N shows more: a collapsed lane opens to the best seven, the best seven to all. The objective headings (with their points, cleared counts and No team marks), the lane's figures and its Teams section stay. The collapsed lanes SHALL be remembered per browser (`legendaryEvents.eventBoardCollapsedLanes`), so they stay collapsed after a reload and on every event. Picking an objective heading in a collapsed lane SHALL expand that lane, so the units that fit the selection show.

#### Scenario: Collapse one lane

- **GIVEN** the Teams tab of Lysander with all three lanes shown
- **WHEN** the user presses Collapse under Alpha's unit table
- **THEN** Alpha lists no units but keeps its objective headings and team cards, an Expand button replaces Collapse, and Beta and Gamma still list their units; pressing Expand lists Alpha's best seven again

#### Scenario: Hidden units row

- **GIVEN** Alpha's first column lists 12 units under the best seven and its second 5
- **WHEN** the table renders
- **THEN** the last row reads "+5" under the first column and nothing under the second, and Show all is offered; pressing +5 shows all of Alpha's units, the row goes away and Show all reads Show best 7

#### Scenario: A collapsed lane stays collapsed after a reload

- **GIVEN** Alpha collapsed
- **WHEN** the user reloads the page
- **THEN** Alpha still lists no units and Beta and Gamma still list theirs

#### Scenario: Picking an objective opens a collapsed lane

- **GIVEN** Alpha collapsed
- **WHEN** the user picks one of Alpha's objective headings
- **THEN** Alpha expands and lists the units that fit the picked objective
