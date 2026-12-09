## MODIFIED Requirements

### Requirement: The options dialog compares rarity and rank, with off-objective units apart

The "All N options" dialog SHALL list the featured hero pinned on top, then every eligible unit strongest first, each with its rarity, stars and rank at the cap as icons instead of its power; the footer SHALL keep the picked team's power. Below a divider ("N units break an objective") it SHALL list the units of the allowed factions that break an active objective, strongest first, still pickable to compare power. A unit whose own rarity, stars or rank is above the tier's cap SHALL carry a "lowered" mark, in the dialog and in the suggested team, whose hint (tooltip on hover, popover on tap) shows the unit's own rarity, stars and rank and what it fights at here.

#### Scenario: No Psyker

- **GIVEN** Nubari battle 11 (`NotTrait` Psyker), an owned Ultramarines non-Psyker and an owned Blood Angels Psyker
- **WHEN** the player opens all options
- **THEN** the dialog lists Nubari, the non-Psyker, then "1 unit breaks an objective" and the Psyker

#### Scenario: A unit above the cap

- **GIVEN** a Gold 3 unit in a Rare battle's options
- **WHEN** the player taps its "lowered" mark
- **THEN** a popover shows "Yours" with its own rarity, stars and Gold 3, and "Fights here at" with the Rare cap's
