# link-sync Specification

## Purpose

Let players on Windows (and, by upload, on a Mac) sync Incursion, regular campaign and Onslaught progress that the Tacticus API does not share, from the game's own progress file, through Tacticus Planner Link or a manual upload.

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

### Requirement: The dialog checks Link on open and reads the file only on Sync

Opening the Link dialog SHALL check Link's status (`GET /v1/status` only, fixed port then two fallbacks), and again when the player returns to the tab or clicks **Check again**. Only **Sync** SHALL read the file. When no port answers, the dialog SHALL show that Link is not running, with the download link, how to re-allow local access, and **Upload file**.

#### Scenario: Opening the dialog

- **WHEN** a signed-in player opens the Link dialog and does not click Sync
- **THEN** only Link's status is requested, never the file

#### Scenario: Link not running

- **WHEN** the dialog opens and no port answers
- **THEN** the dialog shows the not-running state with download, re-allow and Upload file, and offers Check again instead of Sync

### Requirement: Link requests can't stall the dialog

Every localhost request SHALL time out (10 s per status check, 30 s for the file), and the dialog SHALL close at any time, also while a sync runs. A file read that fails or times out after Link answered its status SHALL show as a failed sync, not as Link not running. A file that comes without a valid `X-File-Modified-At` SHALL NOT be sent, so the API's older-than-last-sync guard always applies. A picked file that the browser cannot read SHALL show as a failed sync.

#### Scenario: Port held by a program that never answers

- **WHEN** a status or file request gets no answer
- **THEN** it times out and the player can close the dialog meanwhile

#### Scenario: No write time from Link

- **WHEN** Link serves the file without `X-File-Modified-At`
- **THEN** nothing is sent and the dialog shows the sync failed

### Requirement: The dialog says what the player needs

Before syncing, the dialog SHALL say that Tacticus for PC must be installed on this PC and started before syncing, with a link to the official Tacticus PC download page. When Link answers, it SHALL show Link's version and when the game last wrote its file, and ask the player to start the game first when that was over a day ago.

#### Scenario: Old game file

- **WHEN** Link reports that the game wrote its file more than a day ago
- **THEN** the dialog asks the player to start Tacticus on this PC before syncing

### Requirement: The dialog points to newer Link releases

When Link answers, the dialog SHALL compare its version with the latest published release of `TacticusPlanner/tacticus-planner-link` (GitHub's public releases API, at most hourly) and, when a newer x.y.z is out, say so with the download link; the installer updates Link in place. Link itself SHALL NOT check for updates (it makes no outbound calls). Dev builds (0.0.0) and unreadable versions SHALL never show the notice, and a failed lookup SHALL show nothing.

#### Scenario: Newer release

- **WHEN** Link 0.1.0 answers and the latest release is v0.2.0
- **THEN** the dialog says Link 0.2.0 is available, with the download link

### Requirement: Upload file explains where the file is

**Upload file** SHALL first show where the game keeps the file on Windows and on a Mac (each folder path with a copy button and how to paste it into the file picker, the player's own platform first), then open the file picker and feed the chosen file through the same extractor and upload.

#### Scenario: Upload file

- **WHEN** the player clicks Upload file
- **THEN** the dialog shows the Windows and Mac game folder paths, each with a copy button, before opening the file picker

### Requirement: A Mac gets the upload only

On a Mac (not an iPhone or iPad, which also report a Mac), signed-in players SHALL see the Link icon too. Its dialog SHALL say that Link runs on Windows only for now, show the upload help with the Mac path first, and offer only **Choose file**. It SHALL NOT call localhost.

#### Scenario: Opening the dialog on a Mac

- **WHEN** a signed-in player on a Mac opens the dialog and uploads the game file
- **THEN** the file is sent like any upload and Link's status is never requested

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
