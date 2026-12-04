# Spec Delta

## ADDED Requirements

### Requirement: Collection offers an export shortcut

For a signed-in player whose roster has synced, the Collection toolbar's Find slot SHALL end with an "Export collection" button, after the Snapshots menu. It SHALL open the Export data dialog (`data-export`) with only Collection ticked and the remembered format, and a choice made there SHALL NOT change what the account menu's Export data remembers. Signed-out players, and signed-in players with no synced roster, SHALL NOT see the button. It SHALL stay available while compare mode or select mode is on.

#### Scenario: Export from Collection

- **WHEN** a signed-in player with a synced roster activates Export collection on the Collection page
- **THEN** the Export data dialog opens with only Collection ticked

#### Scenario: Account menu choice is kept

- **WHEN** the player last exported Goals and Teams from the account menu, then exports Collection from the Collection page, then opens Export data from the account menu again
- **THEN** Goals and Teams are ticked, not Collection

#### Scenario: Signed out

- **WHEN** a signed-out visitor opens the Collection page
- **THEN** no Export collection button is shown

#### Scenario: No synced roster

- **WHEN** a signed-in player whose roster has never synced opens the Collection page
- **THEN** no Export collection button is shown
