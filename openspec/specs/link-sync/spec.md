# link-sync Specification

## Purpose

TBD - created by archiving change link-sync. Update Purpose after archive.

## Requirements

### Requirement: The extractor turns the game file into sync sections

`@workspace/link-extractor` SHALL parse the text of `user_progression.json` and return the `incursion`, `campaigns` and `onslaught` sections of the `link/sync` request, each with a SHA-256 `hash` of its canonical JSON, plus `playerName`. A section whose part of the file fails its schema SHALL be returned as `formatChanged` and SHALL NOT be sent; the other sections SHALL still be returned. Text that is not JSON SHALL fail as a whole.

#### Scenario: Fixture parses

- **WHEN** the redacted Dec 10 fixture is parsed
- **THEN** all three sections are returned, Incursion holds every MoW with progress, campaigns hold the 16 regular campaigns, and Onslaught holds three alliances

#### Scenario: One section changed format

- **WHEN** the fixture's `onslaught.data` is replaced by an array
- **THEN** `onslaught` is `formatChanged` and `incursion` and `campaigns` are still returned

### Requirement: Link UI is staging-only

The Link icon, dialog and source lines SHALL render only when `VITE_TACTICUS_LINK` is exactly `true`, which only `apps/web/.env.staging` sets.

#### Scenario: Production build

- **WHEN** the flag is not set
- **THEN** no Link icon or dialog appears and nothing calls localhost

### Requirement: Sync calls localhost only after a click

The Link dialog SHALL call Link's local endpoint only after the player clicks **Sync**, trying the fixed port and then two fallbacks. When none answers, it SHALL show that Link is not running, how to start an installed Link from the Start menu (Link does not start with Windows unless the player opts in), the download link, how to re-allow local access, and **Upload file**. **Upload file** SHALL feed the chosen file through the same extractor and upload.

#### Scenario: Opening the dialog

- **WHEN** a signed-in player opens the Link dialog and does not click Sync
- **THEN** no request goes to `127.0.0.1`

#### Scenario: Link not running

- **WHEN** the player clicks Sync and no port answers
- **THEN** the dialog shows the not-running state with download, re-allow and Upload file

### Requirement: Sync uploads right away and reports what changed

After parsing, the web app SHALL warn and ask before sending when the file's player name differs from the profile's synced player name; otherwise it SHALL send the sections to `POST link/sync` right away with the player's normal token, then show per section whether it was updated (with counts), unchanged, older than the last sync, or could not be read after a game update. It SHALL then refresh the Incursion, battle-progress and Onslaught overrides.

#### Scenario: Normal sync

- **WHEN** a player whose file matches their synced name clicks Sync
- **THEN** the sections are sent without a review step and the summary lists each section's result

#### Scenario: Different account

- **WHEN** the file's player name differs from the synced player name
- **THEN** the dialog warns and sends nothing until the player confirms

### Requirement: Views show the game-file source

The My Game Incursions, campaign battle and Onslaught views SHALL show "From your game file, <relative time>" for a section the last sync wrote, from `GET link/sync`.

#### Scenario: After a sync

- **WHEN** a player synced Incursion two hours ago
- **THEN** the Incursions view shows "From your game file, 2 hours ago"
