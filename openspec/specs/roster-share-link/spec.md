# roster-share-link Specification

## Purpose

How a signed-in player shares a read-only link to their live roster from Collection, and what anyone who opens that link sees. The API side is the `share-links` capability in tacticus-planner-api.

## Requirements

### Requirement: A signed-in player can share their roster by link

Collection SHALL show a **Share roster** button in its toolbar actions for a signed-in player once a roster has been synced. It SHALL open a dialog that, without a link, offers **Create link**, and with a link shows the full URL with **Copy link**, the device's native share where the browser supports it, when the link was created, **Create new link** and **Turn off link**. Both SHALL ask for confirmation, because the current link stops working at once. Creating a link before any sync SHALL say that the roster needs to sync first.

#### Scenario: Creating and copying a link

- **WHEN** a signed-in player with a synced roster opens Share roster and taps Create link, then Copy link
- **THEN** the dialog shows `/shared/roster/<token>` on the planner's origin and copies it to the clipboard

#### Scenario: Replacing a link

- **WHEN** the player taps Create new link and confirms
- **THEN** a new link is shown and the old link shows "This link doesn't work" to anyone who opens it

#### Scenario: Turning a link off

- **WHEN** the player taps Turn off link and confirms
- **THEN** the dialog returns to Create link and the old link no longer works

#### Scenario: No roster yet

- **WHEN** a signed-in player has not synced a roster
- **THEN** Collection does not show Share roster

### Requirement: Anyone with the link can view the shared roster read-only

The route `/shared/roster/:token` SHALL be public and SHALL show the owner's live roster (the latest sync) in the Collection's Cards and Roster views, with the owner's in-game name and the sync date, without signing in. It SHALL offer search, sort, filters, grouping and Owned only, and SHALL hide quick filters and team filters, which read the visitor's own data. It SHALL show no select mode and no actions that change data. The page SHALL ask search engines not to index it.

#### Scenario: Opening a shared link signed out

- **WHEN** a signed-out visitor opens a working shared roster link
- **THEN** the page shows "<name>'s roster", the sync date and the owner's units, and no sign-in prompt

#### Scenario: Owned only applies to the owner's roster

- **WHEN** the visitor turns Owned only on
- **THEN** only units the owner has are listed

### Requirement: A shared roster link that cannot be read says why

The shared roster page SHALL show "This link doesn't work" with a way to the visitor's own Collection when the API answers 404 (unknown, replaced or turned off), SHALL say when to try again when it answers 429, and SHALL offer Retry for other failures.

#### Scenario: A turned-off link

- **WHEN** a visitor opens a link the owner turned off
- **THEN** the page shows "This link doesn't work" and a button to open Collection

#### Scenario: Too many reads

- **WHEN** the API answers 429 with Retry-After
- **THEN** the page shows "Too many views" and when to try again, without retrying on its own
