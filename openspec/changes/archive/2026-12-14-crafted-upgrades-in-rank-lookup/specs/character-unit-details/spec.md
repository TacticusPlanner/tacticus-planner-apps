## ADDED Requirements

### Requirement: Crafted upgrades needed

The Rank-up materials tab SHALL show "Crafted upgrades needed" after "Upgrades by rank": one entry per crafted upgrade filling a slot in the applied range (not recipe parts), highest rarity first. An entry SHALL show the icon, the name linking to its Library › Upgrades details, the slot count, the rarity and its energy. It SHALL be a table on desktop, cards on a phone, and left out when the range has no crafted upgrade.

#### Scenario: Crafted slot

- **GIVEN** a character whose Stone II slots are a basic upgrade and "Crafted Plate"
- **WHEN** a signed-out visitor applies Stone II to Stone III
- **THEN** "Crafted upgrades needed" lists only Crafted Plate with count 1, and its name links to `/library/upgrades?material=<id>`

#### Scenario: No crafted upgrade in the range

- **WHEN** the range's slots are all basic upgrades
- **THEN** there is no "Crafted upgrades needed" section

### Requirement: Owned crafted upgrades

Signed in, each "Crafted upgrades needed" entry SHALL also show Owned and Missing. Owned SHALL count the copies applied to its slots plus crafted copies in the inventory once "Include my upgrades" is on, and 0 otherwise. Missing SHALL be the count minus Owned, never below 0.

#### Scenario: Crafted copies in the inventory

- **GIVEN** a signed-in player with one Crafted Plate in the inventory and "Include my upgrades" on
- **WHEN** they look up Stone II to Stone III
- **THEN** Crafted Plate shows count 1, owned 1 and missing 0

### Requirement: Crafted upgrade energy

Each "Crafted upgrades needed" entry SHALL show Energy each, the energy to farm the basic parts of one (its recipe reduced to basic materials, each at the battle with the lowest energy per drop on average, reached or not), and Energy total, Energy each times Missing. A part no battle drops SHALL be left out and the energy marked "+"; when no part is farmable both SHALL read "–".

#### Scenario: Energy for the missing copies

- **GIVEN** Crafted Plate made of 2 of a part at 6 energy a drop and 1 of a part at 5
- **WHEN** a signed-out visitor looks up a range with one Crafted Plate slot
- **THEN** its energy each and energy total both read 17

#### Scenario: Owned copy costs nothing more

- **GIVEN** the same Crafted Plate with one copy owned and "Include my upgrades" on
- **WHEN** the player looks up that range
- **THEN** energy each reads 17 and energy total 0
