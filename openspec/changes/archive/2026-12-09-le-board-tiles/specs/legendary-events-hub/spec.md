## MODIFIED Requirements

### Requirement: The Teams tab shows an Event board of the shown lanes

The Teams tab SHALL show, after the lane selection, an Event board headed **Teams**, with a **Leaderboards** button at the right of the heading that selects the Leaderboards tab, laid out like V1's Teams tab: one column per shown lane in lane order, laid out by the board's own width rather than the screen's: lanes share a row only when each has room for its five objective columns of at least 8rem (about 41rem each: two a row from 84rem of board width, three from 127rem), and stack below that, so no objective column is clipped and every tile keeps room for its name (a 1440px screen with the sidebar shows one lane a row). Each column SHALL show its name, then its allowed-units rule as the shared allowed factions chip (the factions of the units the lane allows, the rule as its note; the rule as text when the lane allows no known unit), and its overview figures (see "Lane overview section"), a unit table, then the lane's Teams section with its team cards, Create team and Suggest teams (see `legendary-event-teams`), so a lane's teams are edited in place. The unit table SHALL have one column per objective in objective order, headed by its icon, label, points and "cleared / battles" from synced progress (omitted while progress is unavailable), listing every unit the lane allows that satisfies it: owned units first by power, strongest first, then units the player does not own, marked "Locked"; a dashed line SHALL follow the fifth unit. Pressing objective headings SHALL select them: the selected objectives merge into one leading column listing the units that satisfy all of them, until the selection is cleared. Pressing a unit SHALL do what pressing its column does: in an unselected column it selects that column's objective; in the selected (merged) column it clears the selection. While any objective is selected a toolbar above the table SHALL show a **Team for N objectives** button, which opens the page's team editor on a new team with the selected objectives and no members, and an icon button that clears the selection. Every unit SHALL show as a unit chip (see the unit chip requirement), in the unit table and on the team cards alike; no chip SHALL show stars, which appear only in the unit details. Once teams have loaded, an objective no saved team covers SHALL be marked "No team". Each column SHALL list its best seven units (the dashed team line still under the fifth) by default, on every screen size; the lane's Units control picks Collapse, Best 7 or Expand (see "Event board unit lists collapse"). On a phone (below 768px) the unit table SHALL NOT scroll vertically inside the page. The unit table scrolls in both directions inside its box; its heading row SHALL stay at the top and span every column, moving sideways with the columns when they are wider than the box.

The Teams tab SHALL NOT show a leaderboard; the Eligibility leaderboard is on the Leaderboards tab.

#### Scenario: Board shows the shown lanes

- **GIVEN** Alpha and Beta each have one saved team and all three lanes are shown
- **WHEN** the user opens the Teams tab
- **THEN** the board is headed Teams with a Leaderboards button, and shows three lane columns with their figures and objectives, one team card in Alpha and in Beta, Gamma's empty state, and no leaderboard; the Leaderboards button opens the Leaderboards tab with the cross-lane leaderboard

#### Scenario: Uncovered objective

- **GIVEN** no saved Alpha team covers Alpha's second objective
- **WHEN** the Event board renders
- **THEN** that objective is marked "No team"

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
  - **Beside the portrait** (a row, with the ability levels side by side under the name) or **across the top**, above the portrait. Every chip in one place SHALL use the same layout:
    - **The unit table** (and the Teams overview's top-seven popover): a V1-style **tile**: square-edged, on the rank colour (stronger than the chips' shading), a 32px portrait with its rarity badge, a 24px rank icon, then the name with the ability levels side by side under it.
    - **Team cards and token cards:** beside the portrait, with the ability levels side by side.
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

#### Scenario: Name on top in narrow columns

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

Each Event board lane SHALL let the player collapse its unit table to the objective headings ("minimize all the characters listed in an LRE track", December 2026 survey): above the table one segmented control labelled Units picks **Collapse** (the lane lists no units), **Best 7** or **Expand** (every unit; offered only when a column has more than seven). Under the listed units one more row SHALL show, per column, **+N**: the units the column leaves hidden (all of them while collapsed, those past the seventh under Best 7, none once expanded; the row is left out when nothing is hidden). Pressing a +N shows more: a collapsed lane opens to Best 7, Best 7 expands. The objective headings (with their points, cleared counts and No team marks), the lane's figures and its Teams section stay. The collapsed lanes SHALL be remembered per browser (`legendaryEvents.eventBoardCollapsedLanes`), so they stay collapsed after a reload and on every event. Picking an objective heading in a collapsed lane SHALL expand that lane, so the units that fit the selection show.

#### Scenario: Collapse one lane

- **GIVEN** the Teams tab of Lysander with all three lanes shown
- **WHEN** the user picks Collapse above Alpha's unit table
- **THEN** Alpha lists no units but keeps its objective headings and team cards, Collapse reads as picked, and Beta and Gamma still list their units; picking Best 7 lists Alpha's units again

#### Scenario: Hidden units row

- **GIVEN** Alpha's first column lists 12 units under Best 7 and its second 5
- **WHEN** the table renders
- **THEN** the last row reads "+5" under the first column and nothing under the second; pressing +5 expands Alpha and the row goes away

#### Scenario: A collapsed lane stays collapsed after a reload

- **GIVEN** Alpha collapsed
- **WHEN** the user reloads the page
- **THEN** Alpha still lists no units and Beta and Gamma still list theirs

#### Scenario: Picking an objective opens a collapsed lane

- **GIVEN** Alpha collapsed
- **WHEN** the user picks one of Alpha's objective headings
- **THEN** Alpha expands and lists the units that fit the picked objective
