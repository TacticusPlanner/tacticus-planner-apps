# player-data-sync-status Specification

## Purpose

What the player-data Sync controls tell the player when a sync fails for a reason only they can fix.

## Requirements

### Requirement: A refused Tacticus key has its own sync message

When a player-data sync fails because the API answers 422 with `issueCode` `tacticusApiKeyForbidden`, the Sync controls SHALL show a translated message saying Tacticus refused the API key and that a new key is saved in the account settings, instead of the raw error. Any other sync failure SHALL keep its current text.

#### Scenario: Revoked key

- **GIVEN** a player whose saved Tacticus API key was revoked in the game
- **WHEN** a player-data sync runs
- **THEN** the Sync control's status says Tacticus refused the API key, not "request failed with status 422"
