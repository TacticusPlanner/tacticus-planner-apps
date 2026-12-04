# data-export Specification

## Purpose

Lets a signed-in player download a point-in-time copy of their planner data
(roster, inventory, goals, projects, teams and campaign progress) as CSV or
JSON, for spreadsheets and other tools, in a stable documented format.

## Requirements

### Requirement: Export data dialog offers sections and formats

The Export data dialog SHALL let the player tick any of six sections (Collection, Inventory, Goals, Projects, Teams, Campaign progress) and choose one format, CSV or JSON. Each section SHALL show a one-line count of what it holds. The export action SHALL be disabled while no section is ticked. It is a task dialog: centered on desktop, a full-screen bottom sheet below 768px.

#### Scenario: First open ticks every available section

- **WHEN** a signed-in player with a synced roster opens Export data for the first time from the account menu
- **THEN** all six sections are ticked, the format is JSON, and each section shows its count (for example "Collection · 142 characters, 18 MoWs")

#### Scenario: Nothing ticked

- **WHEN** the player unticks every section
- **THEN** the "Export data" button is disabled

#### Scenario: Phone layout

- **WHEN** the dialog opens below 768px
- **THEN** it is a full-screen bottom sheet with the same content and a footer holding "Cancel" and "Export data"

### Requirement: The dialog says what the download will be

Below the format choice the dialog SHALL state the file it will produce: "One .json file" for JSON, "One .csv file" when the ticked sections yield one CSV table, and "A .zip with N .csv files" when they yield several. With nothing ticked there SHALL be no hint.

#### Scenario: Several CSV tables

- **WHEN** CSV is chosen with Collection and Goals ticked
- **THEN** the hint reads "A .zip with 2 .csv files"

#### Scenario: One CSV table

- **WHEN** CSV is chosen with only Goals ticked
- **THEN** the hint reads "One .csv file"

### Requirement: Export choices are remembered per browser

The dialog SHALL remember the last ticked sections and format in this browser, and SHALL open with them next time it is opened from the account menu. Storage that cannot be read SHALL fall back to the first-open defaults.

#### Scenario: Reopening keeps the choice

- **WHEN** the player exports only Inventory as CSV and later reopens the dialog from the account menu
- **THEN** only Inventory is ticked and CSV is selected

### Requirement: Roster sections need a synced roster

Collection, Inventory and Campaign progress SHALL be disabled and unticked when the player has no synced Tacticus roster, with a note that links to Account settings to connect Tacticus. Goals, Projects and Teams SHALL stay available. When the roster is synced the dialog SHALL show when it was last synced.

#### Scenario: No Tacticus link

- **WHEN** a signed-in player without a synced roster opens the dialog
- **THEN** Collection, Inventory and Campaign progress are disabled with the note "Connect your Tacticus account to export your roster", and Goals, Projects and Teams can be exported

#### Scenario: Synced roster

- **WHEN** the roster was last synced three hours ago
- **THEN** the dialog shows "Roster synced 3 hours ago"

### Requirement: An export is complete or not downloaded

The export SHALL download only when every ticked section loaded. If any ticked section fails to load, nothing SHALL download, the dialog SHALL stay open, the failed section SHALL say under its checkbox that it could not be loaded, and the dialog SHALL show the shared read-failure message with Retry. While a section loads, its count line SHALL show a skeleton line. While server sections load, the export button SHALL show a busy state and ignore repeat presses. While a file is being built and saved, Cancel SHALL be disabled and dismissing the dialog SHALL do nothing, so a closed dialog never finishes an export. On the iOS home-screen app, when the share sheet refuses to open because the press no longer counts as a gesture, the dialog SHALL stay open and ask the player to press Export data again.

#### Scenario: Teams fail to load

- **WHEN** the player exports Goals and Teams and the teams request fails
- **THEN** no file downloads, the Teams line says it could not be loaded, and Retry reads the teams again

#### Scenario: Successful export

- **WHEN** every ticked section loads
- **THEN** one file downloads and the dialog closes

### Requirement: Files are named after the player and the day

The downloaded file SHALL be named `tacticus-planner-<name>-<yyyy-mm-dd>` plus `.json`, `.zip`, or, for a single CSV table, `-<table>.csv`, where `<name>` is the player's display name reduced to lowercase letters, digits and hyphens (`player` when nothing remains) and the date is the local date.

#### Scenario: JSON file name

- **WHEN** player "Space Wolf" exports JSON on 2026-12-04
- **THEN** the file is `tacticus-planner-space-wolf-2026-12-04.json`

#### Scenario: Single CSV table

- **WHEN** the same player exports only Teams as CSV that day
- **THEN** the file is `tacticus-planner-space-wolf-2026-12-04-teams.csv`

### Requirement: JSON export is one versioned document

A JSON export SHALL be one document with `format: "tacticus-planner-export"`, `version: 1`, `exportedAt` (ISO 8601 UTC), `appVersion`, `rosterSyncedAt` (or null) and one top-level key per ticked section: `collection`, `inventory`, `goals`, `projects`, `teams`, `campaignProgress`. Unticked sections SHALL be absent. Within version 1 fields MAY be added but SHALL NOT be renamed or removed.

#### Scenario: Two sections as JSON

- **WHEN** the player exports Goals and Teams as JSON
- **THEN** the document has `format`, `version` 1, `exportedAt`, `appVersion`, `rosterSyncedAt`, `goals` and `teams`, and no `collection`, `inventory`, `projects` or `campaignProgress`

### Requirement: Records carry stable ids and display names

Every exported unit, upgrade, equipment item, goal, project, team and campaign SHALL carry its stable id. Units, upgrades, equipment, factions and campaigns SHALL also carry their display name in the player's current UI language. Enumerated values (rarity, stars, rank, goal type and status, team modes) SHALL be exported as their stable English ids, for example `Legendary`, `RedFourStars`, `Diamond1`.

#### Scenario: Names follow the UI language

- **WHEN** a player using the French UI exports Collection
- **THEN** unit names are French and unit ids, rarity, stars and rank are the same as in an English export

### Requirement: Collection lists owned and locked units

The Collection section SHALL list every owned character and Machine of War with kind, id, name, faction, grand alliance, rarity, stars, stars level (0–14), rank (characters), level, xp, shards, mythic shards, both ability levels, upgrades applied at the current rank (0–6, characters) and each equipment slot's item id, name and level (characters). It SHALL also list each unit the player does not own yet but has shards for, marked not owned, with its shards and mythic shards.

#### Scenario: Owned character

- **WHEN** the roster holds a Legendary Diamond 1 character with four red stars at level 45
- **THEN** its record has kind `character`, owned true, rarity `Legendary`, stars `RedFourStars`, stars level 9, rank `Diamond1` and level 45

#### Scenario: Locked unit with shards

- **WHEN** the player has 37 shards of a unit they do not own
- **THEN** that unit is listed with owned false and shards 37, and its rarity, stars, rank and level are empty

### Requirement: Inventory lists materials, equipment and resources

The Inventory section SHALL list upgrade materials (id, name, rarity, amount), equipment items (id, name, slot, rarity, level, amount) and resources: XP books, orbs and ability badges by alliance and rarity, forge badges by rarity, Machine of War components by alliance, requisition orders (regular and blessed) and reset stones. Items with amount 0 SHALL be left out.

#### Scenario: Orbs by alliance

- **WHEN** the player holds 12 Legendary Imperial orbs
- **THEN** resources include a row for orbs, alliance Imperial, rarity Legendary, amount 12

### Requirement: Goals, projects and teams are exported in full

The Goals section SHALL include active, paused, completed and archived goals with id, unit, goal type, status, global priority, from and to targets, project names, notes, created and updated times. The Projects section SHALL include every project with id, name, description, status, whether it is the default, target, goal count and goal ids. The Teams section SHALL include every team in saved order with id, name, modes, character ids and names, Machine of War, rarity cap and notes.

#### Scenario: Archived goals are included

- **WHEN** the player has 25 active and 12 archived goals
- **THEN** the Goals section lists 37 goals and the dialog count reads "37 goals (12 archived)"

### Requirement: Campaign progress lists each campaign

The Campaign progress section SHALL list one row per campaign the player has progress in, standard, mirror, elite, elite mirror and event campaigns alike, with campaign id, name, type, battles completed, battles total and completion percent. Rows SHALL include medals earned and the medal maximum when the player's medal data is available, and challenge battles completed for event campaigns.

#### Scenario: Standard campaign

- **WHEN** the player's highest completed battle in a 75-battle campaign has index 50 (the frontier battle, so 50 battles before it are cleared)
- **THEN** its row shows battles completed 50, battles total 75 and percent 67

### Requirement: CSV export writes one table per file

A CSV export SHALL write these tables, each only when its section is ticked: `units` (Collection), `upgrades`, `equipment`, `resources` (Inventory), `goals`, `projects`, `teams`, `campaigns` (Campaign progress). One resulting table SHALL download as a `.csv`; several SHALL download as one `.zip` holding `<table>.csv` files. Each file SHALL be UTF-8 with a byte-order mark, a header row, comma separators and RFC 4180 quoting. List values inside one cell SHALL be joined with `; `.

#### Scenario: Collection and Inventory as CSV

- **WHEN** the player exports Collection and Inventory as CSV
- **THEN** a `.zip` downloads holding `units.csv`, `upgrades.csv`, `equipment.csv` and `resources.csv`

#### Scenario: Notes with commas and line breaks

- **WHEN** a team note contains a comma, a quote and a line break
- **THEN** its cell is quoted, the inner quote doubled, and the row still parses as one record

### Requirement: CSV cells cannot run as spreadsheet formulas

A CSV text cell whose value starts with `=`, `+`, `-`, `@`, a tab or a carriage return SHALL be written with a leading `'` so spreadsheet apps show it as text. Numeric cells SHALL be written unchanged.

#### Scenario: Team named like a formula

- **WHEN** a team is named `=HYPERLINK("x")`
- **THEN** its cell is written as `'=HYPERLINK(""x"")` in quotes

#### Scenario: Negative numbers stay numbers

- **WHEN** a numeric cell holds -3
- **THEN** it is written as -3
