## MODIFIED Requirements

### Requirement: Anyone with the link can view the shared roster read-only

The route `/shared/roster/:token` SHALL be public and SHALL show the owner's live roster (the latest sync) in the Collection's Cards and Roster views, with the owner's in-game name and the sync date, without signing in. It SHALL offer search, sort, filters, grouping and Owned only, and SHALL hide quick filters, team filters and the Goals filter, which read the visitor's own data. It SHALL show no select mode and no actions that change data. The page SHALL ask search engines not to index it.

#### Scenario: Opening a shared link signed out

- **WHEN** a signed-out visitor opens a working shared roster link
- **THEN** the page shows "<name>'s roster", the sync date and the owner's units, and no sign-in prompt

#### Scenario: Owned only applies to the owner's roster

- **WHEN** the visitor turns Owned only on
- **THEN** only units the owner has are listed
