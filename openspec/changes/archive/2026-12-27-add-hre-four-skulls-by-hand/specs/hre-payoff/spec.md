## ADDED Requirements

### Requirement: A running event lists battles to play by hand for 4 skulls

Under the points per raid, a running event SHALL offer a closed "4 skulls by hand" list. It SHALL hold the battles of
today's list that the player has won with 3 medals, that raid at fewer than 4 skulls, and for which their roster has a team
that keeps 4 skulls (team power at most the enemy power divided by 1.2) with at least a 50% estimated chance to win. The
list SHALL go from the safest battle down, chances within a few percent counting as equal, then by the points added to a
raid.

#### Scenario: A raid at 1 skull

- **GIVEN** a battle with 164,164 enemy power that raids at 1 skull
- **WHEN** the player's best allied team within 136,803 power has a 69% chance
- **THEN** the battle is listed with that team, its power and the 136,803 limit, about 69% to win, and its points beside a
  raid's

#### Scenario: Not won yet

- **GIVEN** a battle without 3 medals, where the campaign's own characters must be deployed
- **THEN** it isn't listed

### Requirement: A team by hand is the best one its power limit allows

The team SHALL come from the player's own characters of the factions the battle allows, up to its slots and at its rarity
cap, and SHALL have the highest estimated strength within the power limit. The chance SHALL be the Legendary Event clear
estimate, and the list SHALL say that it wasn't measured on campaign battles. The points SHALL be those of a Lightning
Victory, where the battle has one, with nobody lost, and the list SHALL say what a defeated character and a missed
Lightning Victory cost.

#### Scenario: Few teams fit

- **WHEN** no battle has such a team
- **THEN** the opened list says so

### Requirement: A battle by hand offers other teams

Each listed battle SHALL open a dialog with up to three random teams from the same characters, slots and power limit, each
with its characters' power, its total power and its estimated chance to win. Rerolling SHALL draw new teams, avoiding the
ones on screen where others exist. Teams with at least a 50% chance SHALL come first; without one, the dialog SHALL show
the closest teams and say that they are below it.

#### Scenario: Reroll

- **GIVEN** three teams on screen and others that fit
- **WHEN** the player rerolls
- **THEN** teams that weren't on screen replace them

### Requirement: Locks and filters shape the teams by hand

In the other teams of a battle, the player SHALL be able to lock characters, from a team or from a picker, so that every
rolled team holds them, and to filter who fills the other slots by the team picker's filters (trait, damage type, faction,
rank and the rest). Locks and filters SHALL last until the dialog closes.

#### Scenario: One strong character and weak ones

- **GIVEN** a locked character that takes most of the power limit
- **WHEN** the player rerolls
- **THEN** every team holds that character, and the other slots go to characters that fit the power left

#### Scenario: Locked characters are too strong

- **WHEN** the locked characters alone have more power than the limit
- **THEN** the dialog shows no team and says that they are over the limit for 4 skulls

#### Scenario: Filter by trait

- **WHEN** the player picks a trait
- **THEN** new teams fill every slot that isn't locked with characters that have it
