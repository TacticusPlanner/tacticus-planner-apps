## MODIFIED Requirements

### Requirement: What-if ticks on the run tab

Signed in, with the token plan and synced values ready and the event not archived, the run tab's Synced progress section SHALL offer **What if**: on desktop a switch beside its heading (off on open); below 768px a **What if** button beside the heading that opens a full-screen dialog (see "Phone What if and Edit marks sheets"), where closing the dialog (Done) turns What if off. With What if on, every not-cleared cell SHALL be a checkbox the player ticks for a battle or objective they expect to clear (cleared cells stay read-only, saved marks are hidden and Edit marks is off); ticking an objective of a battle not won in sync also ticks its defeat-all, and unticking defeat-all unticks that battle's objectives. Ticks SHALL never be saved: they last while the page is open on this event, and turning the switch off or pressing **Reset** clears them. The ticks are applied to a copy of the synced entry as if played now: each ticked battle spends one token, clears its ticked cells and, once won, earns its full kill and high scores; the points pay every milestone they cross (with the synced per-payout bonus). Tokens the ticks take beyond the ones held now SHALL come from the run's later tokens (free, then ads, then planned bonus delivery), and the run then supplies 0, never fewer; later runs keep their own. The character step line SHALL still count the ad and bonus delivery tokens the ticks took among those it counts on, and SHALL add the tokens the run can't pay for to its token shortfall. The token plan, forecast and Run status figures SHALL recompute from that copy. On desktop a panel, pinned to the bottom of the screen while the section is in view, SHALL show "What if: N battles (N tokens)" with "Not saved" and Reset, then Points, Currency, Chests and Shards under Now and End of run R as "before → with the ticks" with the change ("+187"), the next milestone, and the character step line (with its token shortfall) with the ticks. Before any tick the panel shows "Tick the battles and objectives you expect to clear to see what they change." A tick that a later sync clears is dropped from the copy.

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

#### Scenario: More battles than tokens

- **GIVEN** a run in progress that still supplies 32 tokens and a planned run after it
- **WHEN** the player ticks battles that take 40 tokens
- **THEN** the run in progress supplies 0 tokens, the plan's tokens fall in the next run, and the page keeps working
- **AND** the step line's "T tokens short this run" includes the 8 tokens the run can't pay for
