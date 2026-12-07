## ADDED Requirements

### Requirement: What-if ticks on the run tab

Signed in, with the token plan and synced values ready and the event not archived, the run tab's Synced progress section SHALL offer a **What if** switch beside its heading (off on open, on both forms). With it on, every not-cleared cell SHALL be a checkbox the player ticks for a battle or objective they expect to clear (cleared cells stay read-only, saved marks are hidden and Edit marks is off); ticking an objective of a battle not won in sync also ticks its defeat-all, and unticking defeat-all unticks that battle's objectives. Ticks SHALL never be saved: they last while the page is open on this event, and turning the switch off or pressing **Reset** clears them. The ticks are applied to a copy of the synced entry as if played now: each ticked battle spends one token, clears its ticked cells and, once won, earns its full kill and high scores; the points pay every milestone they cross (with the synced per-payout bonus). The token plan, forecast and Run status figures SHALL recompute from that copy. A panel pinned to the bottom of the screen while the section is in view SHALL show "What if: N battles (N tokens)" with "Not saved" and Reset, then Points, Currency, Chests and Shards under Now and End of run R as "before → with the ticks" with the change ("+187"), the next milestone, and the character step line (with its token shortfall) with the ticks. Before any tick the panel shows "Tick the battles and objectives you expect to clear to see what they change." A tick that a later sync clears is dropped from the copy.

#### Scenario: Ticking a battle

- **GIVEN** the run tab with What if on and Alpha battle 14 not played
- **WHEN** the player ticks its defeat-all
- **THEN** the panel shows "What if: 1 battle (1 token)", Points now rise by the battle's kill score, high score and defeat-all score, and the End of run column and step line show the forecast with one token fewer left and that battle cleared

#### Scenario: Objective of a battle not won

- **WHEN** the player ticks an objective of a battle whose defeat-all is not cleared
- **THEN** the battle's defeat-all is ticked too; unticking the defeat-all unticks both

#### Scenario: Nothing is saved

- **WHEN** the player turns What if off, presses Reset or leaves the page
- **THEN** the ticks are gone and no mark, depth or plan input has changed
