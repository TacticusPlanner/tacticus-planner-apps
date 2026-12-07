## ADDED Requirements

### Requirement: Copy a leaderboard as CSV

The lane and cross-lane leaderboards' controls SHALL end with a **Copy as CSV** button (on mobile, an icon button with that name as its tooltip) that copies the rows as shown, in their shown order (after the search, the filters, Deduct scored points and, on the cross-lane table, the header sort), to the clipboard as CSV with a header row and no byte-order mark, then shows a toast saying the leaderboard was copied, or that it couldn't be. The button SHALL be disabled while the leaderboard shows no row (loading, failed, or an empty body). Cells follow the data export's CSV quoting and formula-guard rules.

#### Scenario: Nothing to copy

- **WHEN** the search matches no unit
- **THEN** Copy as CSV is disabled

### Requirement: Leaderboard CSV columns

Every copied row SHALL start with the unit's localized name, its progression ("Legendary 5★") and its rank ("Diamond I"); a locked unit's rank reads "Locked" with a blank progression, and both are blank while ownership is unknown. A lane leaderboard's CSV SHALL then have one true/false column per lane objective headed by its label in the lane's objective order, the shown points figure ("Remaining" or "Per battle"), the objectives count, and the estimated clears depth ("Clears") when that column is shown. The cross-lane CSV SHALL then have the shown figure per shown lane ("Alpha (Remaining)", blank where the lane disallows the unit), their total, and the objectives the unit meets on each shown lane, joined with "; ".

#### Scenario: Copying a lane leaderboard

- **GIVEN** Lysander Alpha's leaderboard with Dante owned at Legendary 5★ and Diamond I, five Alpha battles cleared, and the search "dante"
- **WHEN** the user presses Copy as CSV
- **THEN** the clipboard holds a header row "Unit,Progression,Rank,", the five Alpha objective labels, "Remaining,Objectives", and one row for Dante ending in "1976,2" (152 per battle × 13 uncleared battles, 2 objectives met), and a toast says the leaderboard was copied

#### Scenario: Copy follows the cross-lane sort

- **GIVEN** the cross-lane table sorted by Progression, with an Epic 2★ unit above Dante at Rare 4★
- **WHEN** the user presses Copy as CSV
- **THEN** the copied rows list the Epic unit first, then Dante, each with its Alpha, Beta and Gamma figures, the total and the met objectives per lane
