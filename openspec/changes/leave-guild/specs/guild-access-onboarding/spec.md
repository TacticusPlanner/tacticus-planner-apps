## ADDED Requirements

### Requirement: Any member can leave their guild in Planner

The registered Guild page SHALL offer Leave guild to every role. For a caller who can sync, it SHALL sit with Delete guild in one "More guild actions" menu beside Sync; for anyone else it SHALL be a button. It SHALL ask for confirmation, saying the guild stays for its other members and that the next sync adds the caller back while they are still in the guild in Tacticus. Confirming SHALL call `DELETE guild/membership` and refresh the shared current-guild query, so the page moves to the registration state without a reload.

#### Scenario: Member leaves a guild whose key no longer works

- **GIVEN** a plain member of a registered guild
- **WHEN** they choose Leave guild and confirm
- **THEN** the guild page shows the registration form

#### Scenario: Leave conflicts with a concurrent change

- **WHEN** `DELETE guild/membership` answers 409 `concurrency`
- **THEN** the confirm stays open with a translated message to retry

### Requirement: Refusals that may mean the caller left point to leaving

When Sync fails with 400 `validation` or 403 `forbidden`, the page SHALL show a hint with an action that opens the Leave guild confirm. The Delete guild dialog SHALL show a hint to use Leave guild after the same two refusals. Neither hint SHALL appear for other failures.

#### Scenario: Tacticus rejects the stored key on sync

- **WHEN** a Leader's sync answers 400 `validation`
- **THEN** the page shows the error and "Not in this guild any more?" with a link that opens the Leave guild confirm

#### Scenario: Tacticus is unavailable

- **WHEN** a sync answers 503
- **THEN** no leave hint is shown
