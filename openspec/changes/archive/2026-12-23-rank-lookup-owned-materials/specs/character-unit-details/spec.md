## ADDED Requirements

### Requirement: Include my upgrades on Rank-up materials

The calculator SHALL have an "Include my upgrades" switch, off by default, below Apply and Share. It SHALL take effect at once without Apply and SHALL NOT be part of the shared URL. On, the synced inventory (crafted upgrades counted as their base materials for the base upgrades) and the upgrades applied to the character from the range's start on SHALL count as Owned. The inventory SHALL count for every character, also one the player hasn't unlocked.

#### Scenario: Character not unlocked

- **GIVEN** a signed-in player with 5 of a material in the inventory and no Hero One in the roster
- **WHEN** they turn on "Include my upgrades" for a range of Hero One that needs 1 of it
- **THEN** the material shows owned 5 and missing 0

### Requirement: Include my upgrades availability

The "Base upgrades needed" and "Crafted upgrades needed" lists SHALL show Owned and Missing only while "Include my upgrades" is on. Signed out, or signed in with nothing synced yet, the switch SHALL be disabled with a note to sign in and sync.

#### Scenario: Switch works without Apply

- **GIVEN** a signed-in player who has changed nothing else
- **WHEN** they turn the switch on, then off
- **THEN** Owned and Missing appear, then disappear, while Apply stays disabled

#### Scenario: Nothing synced yet

- **WHEN** a signed-in player who has never synced opens the tab
- **THEN** the switch is disabled and the note asks them to sign in and sync

## MODIFIED Requirements

### Requirement: Owned crafted upgrades

While "Include my upgrades" is on, each "Crafted upgrades needed" entry SHALL also show Owned and Missing. Owned SHALL count the copies applied to its slots plus crafted copies in the inventory. Missing SHALL be the count minus Owned, never below 0. While it is off, Energy total SHALL count every copy.

#### Scenario: Crafted copies in the inventory

- **GIVEN** a signed-in player with one Crafted Plate in the inventory and "Include my upgrades" on
- **WHEN** they look up Stone II to Stone III
- **THEN** Crafted Plate shows count 1, owned 1 and missing 0
