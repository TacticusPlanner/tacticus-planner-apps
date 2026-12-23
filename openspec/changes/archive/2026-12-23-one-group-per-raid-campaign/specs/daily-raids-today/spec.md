## MODIFIED Requirements

### Requirement: Today groups raids by campaign

Today's plan and Bonus Raids SHALL group their battles by campaign instead of by upgrade, within each goal group (or the one combined list with Combine goals), so the player can raid one campaign's battles in a row. Each campaign (with its difficulty) SHALL show as one group holding every planned location in it, however far apart its upgrades are in the schedule's order: groups SHALL go in the order their campaign first appears in that order ("Today orders upgrades by urgency") and rows in the upgrades' order. Today's plan and Bonus Raids SHALL stay separate lists, and entries revealed by Bonus Raids' "Show more" SHALL join their campaign's group already on screen. With Sort: Rarity, a location SHALL only join a group when that puts it above no higher-rarity row, so a campaign can show again for a lower rarity. A location listed more than once for one upgrade shows once, and a location with no real attempts left today is left out as before. At or above the 768px breakpoint the campaign groups fill the plan card's width in 20rem columns.

#### Scenario: One header per campaign, one row per battle

- **GIVEN** today's top upgrades are farmed at Saim-Hann Elite 38 and Saim-Hann Mirror Elite 4, Saim-Hann Elite 37 and Saim-Hann Mirror Elite 3, Saim-Hann Elite 36 and Saim-Hann Mirror Elite 2, then Saim-Hann Elite 22, then Indomitus Elite 15 and Indomitus Elite 25, then much later Saim-Hann Mirror Elite 27
- **WHEN** Today renders
- **THEN** a "Saim-Hann Elite" group lists Battle 38, 37, 36 and 22, then a "Saim-Hann Mirror Elite" group lists Battle 4, 3, 2 and 27, then an "Indomitus Elite" group lists Battle 15 and 25, each row ending with its upgrade's icon and owned/target count

#### Scenario: A later upgrade's battle joins its campaign's group

- **GIVEN** today's top upgrade is farmed at Saim-Hann Elite 33, the next at Indomitus Mirror Elite 12 and Saim-Hann Elite 11, then one at Indomitus 19
- **WHEN** Today renders
- **THEN** a "Saim-Hann Elite" group lists Battle 33 and 11, followed by Indomitus Mirror Elite 12 and Indomitus 19, each alone in its group as one row naming the location in full

#### Scenario: An upgrade farmed elsewhere does not split a campaign

- **GIVEN** Combine goals is on and today's upgrades, in order, are farmed at Indomitus Mirror Elite 11 and Octarius Elite 12, then Saim-Hann Mirror Elite 28 and Indomitus Elite 9, then Octarius Elite 25 and Indomitus Mirror Elite 23, then Indomitus Elite 34
- **WHEN** Today renders
- **THEN** it shows four groups: Indomitus Mirror Elite with Battle 11 and 23, Octarius Elite with Battle 12 and 25, Saim-Hann Mirror Elite 28, and Indomitus Elite with Battle 9 and 34

#### Scenario: Sort by rarity keeps lower rarities below

- **GIVEN** Sort is Rarity and today's upgrades are a Mythic one at Indomitus Elite 1 and Fall of Cadia Elite 2, a Legendary one at Fall of Cadia Elite 4 and a Common one at Indomitus Elite 3
- **WHEN** Today renders
- **THEN** it shows Indomitus Elite 1, then Fall of Cadia Elite with Battle 2 and 4, then Indomitus Elite 3
