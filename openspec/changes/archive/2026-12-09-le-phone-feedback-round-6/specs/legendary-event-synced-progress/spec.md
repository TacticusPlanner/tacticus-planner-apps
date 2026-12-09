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
- **THEN** each battle is a compact row with the battle number, six indicator cells and the earned points, and the column icons appear once in a header row directly under the sticky tab strip; the grid on the page is read-only (so scrolling past it never opens a mark menu); with marks editable, an **Edit marks** button beside the section heading opens a full-screen dialog with the lane's grid, where tapping a not-cleared cell opens its mark menu and the battle number of an incomplete row is the row action, with touch targets of at least 40px, and a Done button closes it

#### Scenario: Accessible cleared state

- **WHEN** a cell renders
- **THEN** it exposes "cleared" or "not cleared" text to assistive technology in addition to its icon, followed by its mark when it has one, and a not-cleared cell is reachable and operable by keyboard

#### Scenario: Tour step

- **WHEN** the event page tour runs on either form
- **THEN** a step on the run tab highlights the progress grid after the Run inputs step, and its copy mentions that not-cleared cells can be marked Maybe clear or Stop here

### Requirement: What-if ticks on the run tab

Signed in, with the token plan and synced values ready and the event not archived, the run tab's Synced progress section SHALL offer **What if**: on desktop a switch beside its heading (off on open); below 768px a **What if** button beside the heading that opens a full-screen dialog with the lane's grid in What if mode and the panel at its foot, where closing the dialog (Done) turns What if off. With What if on, every not-cleared cell SHALL be a checkbox the player ticks for a battle or objective they expect to clear (cleared cells stay read-only, saved marks are hidden and Edit marks is off); ticking an objective of a battle not won in sync also ticks its defeat-all, and unticking defeat-all unticks that battle's objectives. Ticks SHALL never be saved: they last while the page is open on this event, and turning the switch off or pressing **Reset** clears them. The ticks are applied to a copy of the synced entry as if played now: each ticked battle spends one token, clears its ticked cells and, once won, earns its full kill and high scores; the points pay every milestone they cross (with the synced per-payout bonus). The token plan, forecast and Run status figures SHALL recompute from that copy. A panel (pinned to the bottom of the screen while the section is in view on desktop, at the dialog's foot on a phone) SHALL show "What if: N battles (N tokens)" with "Not saved" and Reset, then Points, Currency, Chests and Shards under Now and End of run R as "before → with the ticks" with the change ("+187"), the next milestone, and the character step line (with its token shortfall) with the ticks. Before any tick the panel shows "Tick the battles and objectives you expect to clear to see what they change." A tick that a later sync clears is dropped from the copy.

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
- **THEN** a full-screen dialog showed the grid with the tick and the panel's "What if: 1 battle (1 token)", and after Done the dialog is closed, the tick is gone and the grid on the page is read-only

#### Scenario: Nothing is saved

- **WHEN** the player turns What if off, presses Reset or leaves the page
- **THEN** the ticks are gone and no mark, depth or plan input has changed
