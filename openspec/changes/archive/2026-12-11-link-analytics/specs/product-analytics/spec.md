## ADDED Requirements

### Requirement: Tacticus Planner Link usage is a declared event

The client SHALL report `link_dialog_opened` when a user opens the Tacticus Planner Link dialog, with the platform (`windows`, or `mac` where the dialog offers the upload only). It SHALL report `link_status_checked` with what the dialog's Link check found (`ready`, `noGameFile` or `notRunning`) and Link's version when Link answered: for the first check after the dialog opens, and again only when a later check finds a different status. It SHALL report `link_sync_finished` whenever a sync ends, with its source (`link` or `upload`), its result (`done`, `notRunning`, `noGameFile`, `badFile` or `failed`), Link's version when the file came through Link, and how many sections the sync updated. These events SHALL carry nothing else: no file content, player name or account data.

#### Scenario: Starting Link while the dialog is open

- **WHEN** an identified user opens the Link dialog with Link not running, starts Link and clicks Check again
- **THEN** `link_status_checked` is reported with status `notRunning`, then with status `ready` and Link's version

#### Scenario: A sync through Link

- **WHEN** an identified user clicks Sync progress and the sync updates the Onslaught section only
- **THEN** `link_sync_finished` is reported with source `link`, result `done`, Link's version and 1 updated section

#### Scenario: Uploading a file that is not a game file

- **WHEN** an identified user picks a file that is not a game file in Upload file
- **THEN** `link_sync_finished` is reported with source `upload`, result `badFile`, no Link version and 0 updated sections
