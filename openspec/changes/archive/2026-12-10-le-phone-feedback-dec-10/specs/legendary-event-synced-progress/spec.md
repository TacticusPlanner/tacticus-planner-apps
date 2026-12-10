## MODIFIED Requirements

### Requirement: Synced progress grid section on the event page

The run tab SHALL render, after its run status line, a Synced progress section with one grid per shown lane (see the event page's lane selection in `legendary-events-hub`), the lanes side by side in lane order at or above 1024px, as the Event board's columns, and stacked below. It SHALL show a header with points earned of maximum (for example "3,410 / 9,000") and a progress bar, then a grid of battles (rows in battle order, 1 to last, in every lane: the run of fully cleared battles from battle 1 is folded behind one row "Battles 1–N cleared" with a Show / Hide toggle; every later battle keeps its place, a fully cleared one muted with no strikethrough) by six columns: defeat-all and the five objectives in catalog order, each headed by its V1-set icon (defeat-all's own icon; objective icons per the objective-icons requirement) and labelled with its per-battle score, the objective's name in a hint on the header. Each cell is a cleared or not-cleared indicator with accessible text, never colour alone; a not-cleared cell is also the control for its Maybe clear / Stop here mark (see "Uncleared objectives can be marked Maybe clear or Stop here"). Each row ends with the battle's earned points of its maximum and its high score when non-zero ("High 31", one word on every screen size, no "HS" abbreviation), and, when the battle is not complete, its row action. A collapsed "How points work" disclosure sits under the header, the same disclosure and text as the lane overview's; the "About marks and estimates" info button beside the section heading explains the estimates and, while marks are editable, the marks. Cleared state, scores and points SHALL be read-only; only marks are editable. The section heading SHALL carry a stable id so the Overview lane summary can scroll to it.

#### Scenario: Lane header totals

- **GIVEN** Lysander Alpha battles' earned points sum to 3,410
- **WHEN** the section renders
- **THEN** the Alpha header shows "3,410 / 9,000" and a bar at about 38%

#### Scenario: Desktop grid

- **WHEN** the section renders at or above 768px
- **THEN** the lane is a full grid with all 18 battle rows and six objective columns visible without horizontal page scroll; a not-cleared cell opens its mark menu as a popover, and each incomplete row ends with a "⋯" row action

#### Scenario: Mobile grid

- **WHEN** the section renders below 768px
- **THEN** each battle is a compact row with the battle number, six indicator cells and the earned points, and the column icons appear once in a header row directly under the sticky tab strip; the grid on the page is read-only (so scrolling past it never opens a mark menu); with marks editable, an **Edit marks** button beside the section heading opens a full-screen dialog (see "Phone What if and Edit marks sheets"), and a Done button closes it

#### Scenario: Accessible cleared state

- **WHEN** a cell renders
- **THEN** it exposes "cleared" or "not cleared" text to assistive technology in addition to its icon, followed by its mark when it has one, and a not-cleared cell is reachable and operable by keyboard

#### Scenario: Tour step

- **WHEN** the event page tour runs on either form
- **THEN** a step on the run tab highlights the progress grid after the Run inputs step, and its copy mentions that not-cleared cells can be marked Maybe clear or Stop here

### Requirement: What-if ticks on the run tab

Signed in, with the token plan and synced values ready and the event not archived, the run tab's Synced progress section SHALL offer **What if**: on desktop a switch beside its heading (off on open); below 768px a **What if** button beside the heading that opens a full-screen dialog (see "Phone What if and Edit marks sheets"), where closing the dialog (Done) turns What if off. With What if on, every not-cleared cell SHALL be a checkbox the player ticks for a battle or objective they expect to clear (cleared cells stay read-only, saved marks are hidden and Edit marks is off); ticking an objective of a battle not won in sync also ticks its defeat-all, and unticking defeat-all unticks that battle's objectives. Ticks SHALL never be saved: they last while the page is open on this event, and turning the switch off or pressing **Reset** clears them. The ticks are applied to a copy of the synced entry as if played now: each ticked battle spends one token, clears its ticked cells and, once won, earns its full kill and high scores; the points pay every milestone they cross (with the synced per-payout bonus). The token plan, forecast and Run status figures SHALL recompute from that copy. On desktop a panel, pinned to the bottom of the screen while the section is in view, SHALL show "What if: N battles (N tokens)" with "Not saved" and Reset, then Points, Currency, Chests and Shards under Now and End of run R as "before → with the ticks" with the change ("+187"), the next milestone, and the character step line (with its token shortfall) with the ticks. Before any tick the panel shows "Tick the battles and objectives you expect to clear to see what they change." A tick that a later sync clears is dropped from the copy.

#### Scenario: Ticking a battle

- **GIVEN** the run tab with What if on and Alpha battle 14 not played
- **WHEN** the player ticks its defeat-all
- **THEN** the panel shows "What if: 1 battle (1 token)", Points now rise by the battle's kill score, high score and defeat-all score, and the End of run column and step line show the forecast with one token fewer left and that battle cleared

#### Scenario: Objective of a battle not won

- **WHEN** the player ticks an objective of a battle whose defeat-all is not cleared
- **THEN** the battle's defeat-all is ticked too; unticking the defeat-all unticks both

#### Scenario: What if on a phone

- **GIVEN** the Progress tab below 768px
- **WHEN** the player taps What if, ticks Alpha battle 14's defeat-all and presses Done
- **THEN** a full-screen dialog showed the lane with the tick and the footer's "1 battle · 1 token", and after Done the dialog is closed, the tick is gone and the grid on the page is read-only

#### Scenario: Nothing is saved

- **WHEN** the player turns What if off, presses Reset or leaves the page
- **THEN** the ticks are gone and no mark, depth or plan input has changed

## ADDED Requirements

### Requirement: Phone What if and Edit marks sheets

Below 768px, What if and Edit marks SHALL open a full-screen dialog (feedback Dec 10) whose header says once what to do (What if: "Tick battles you expect to clear. Tap a battle number to tick the whole battle. Nothing is saved."; Edit marks: "Tap a cell to switch: Maybe clear, Stop here, no mark. Tap a battle number for the whole battle."). With more than one lane shown, a lane switch (one choice per shown lane) SHALL sit under the header and the dialog SHALL show one lane at a time, the first shown lane on opening. The lane SHALL show its header (points earned of the maximum and the bar) and its battle rows with no card around them and no high score. Every cell SHALL be one 36px size: a cell sync cleared is a grey check and never a control; an open cell is a dashed ring.

In What if, an open cell is a checkbox that ticks at once (a filled check once ticked), and an incomplete battle's number is a button that ticks every open cell of the battle (defeat-all first), or clears them once all are ticked. The dialog's footer SHALL pin the result above **Reset** (ghost, unavailable before a tick) and **Done**: "N battles · N tokens" (before a tick, "No battle ticked yet"), then "Points before → with them" and the change, and a **Details** button that expands, in place, the table of Points, Currency, Chests and Shards under Now and End of run, the next milestone and the character step line.

In Edit marks, a tap on an open cell SHALL move its mark on at once, with no menu: no mark → Maybe clear → Stop here → no mark, each step one write; an incomplete battle's number moves every open cell of the battle on from the first one's mark, as one battle write. A cell shows its mark's icon in a ring of the mark's colour. Above a full-width Done the footer SHALL show the marks' key and the shown lane's counts ("2 maybe · 4 battles stopped").

#### Scenario: One lane at a time

- **GIVEN** Alpha and Beta are shown, on a phone
- **WHEN** the player opens What if
- **THEN** the dialog shows Alpha's rows only, under an Alpha / Beta switch; choosing Beta shows Beta's rows

#### Scenario: Tick a whole battle

- **GIVEN** Alpha battle 2 has no cell cleared
- **WHEN** the player taps battle 2's number in What if
- **THEN** its defeat-all and five objectives are ticked, and the footer counts the battle

#### Scenario: Result and Details

- **GIVEN** two ticked battles that raise Points from 12,413 to 12,600
- **WHEN** the footer renders
- **THEN** it reads "2 battles · 2 tokens" and "Points 12,413 → 12,600 +187"; pressing Details shows the full table, the milestone and the step line above Reset and Done

#### Scenario: Cycle a mark

- **GIVEN** Lysander Alpha battle 7's Flying cell is not cleared and not marked
- **WHEN** the player taps it three times in Edit marks
- **THEN** it reads Maybe clear, then Stop here, then no mark, with one cell write per tap and no menu

#### Scenario: Mark a battle from its number

- **GIVEN** Lysander Alpha with no marks, and battle 9 with five open cells
- **WHEN** the player taps battle 9's number in Edit marks
- **THEN** one write marks its five open cells Maybe clear, and the counts read "5 maybe · 0 battles stopped"
