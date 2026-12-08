## ADDED Requirements

### Requirement: Wave spawn points are drawn in yellow

A board SHALL draw a spawn served with `wave` true in yellow, with the same outline width and fill strength as the player's deployment hexes, and SHALL name it "Wave spawn point" in the legend and in the hex's label.

#### Scenario: A Legendary Event battle

- **WHEN** a Legendary Event battle's board is shown
- **THEN** its two wave spawn points are yellow and no red enemy hex is drawn

### Requirement: Enemies stand on their starting hexes

When a battle serves `enemyLineup`, its board SHALL show enemy N of the K-th lineup team on the N-th non-wave spawn point of the K-th enemy team of its spawn set, enemy teams in ascending team order, as the enemy's portrait on that hex. An enemy with no hex left, or one that flies in on its first turn (Stormboyz Strike), is not drawn on the board; the board says how many arrive later.

#### Scenario: Fall of Cadia battle 9

- **WHEN** its board is shown
- **THEN** the 3 Lascannons stand on the first 3 enemy hexes and the 9 Guardsmen on the other 9

### Requirement: An enemy's details open from its hex

Tapping or clicking an enemy portrait on a board SHALL open the same enemy details the battle's enemy list opens: a popover on desktop, a bottom sheet on a phone.

#### Scenario: Tap an enemy

- **WHEN** the player taps the Ancient's hex on Octarius battle 45
- **THEN** the Ancient's details open

### Requirement: A second enemy faction is drawn in purple

The second enemy team of a battle's spawn set SHALL be drawn in purple, both its hexes and its legend entry, so two factions that also fight each other are told apart.

#### Scenario: Octarius battle 45

- **WHEN** its board is shown
- **THEN** the Black Templars stand on red hexes and the Tyranids on purple hexes

### Requirement: Boss platforms show where a boss starts

A Guild Raid boss encounter's board SHALL mark each initial boss platform's hexes as "Boss start" and draw the boss's portrait over each platform, sized to it, saying the boss starts on one of them when there are several. When a battle's lineup is led by a boss NPC and its board has an initial boss platform, the boss SHALL stand on that platform and the rest of its team on the other spawn points in order.

#### Scenario: A Tervigon encounter

- **WHEN** the board of a Tervigon encounter on `GB_01` is shown
- **THEN** both 3-hex platforms are marked and the Tervigon's portrait stands over each

#### Scenario: A Campaign Event final battle

- **WHEN** the board of the Leviathan Campaign Event's final battle is shown
- **THEN** the Hive Tyrant stands over its 3-hex platform and the Tyrant Guard and Termagants on the enemy hexes
