## ADDED Requirements

### Requirement: The Guild section has a Guild Raid group

The Guild section SHALL hold a **Guild Raid** group between its Guild group (Members, Settings) and its Guild War group, listing **Damage** (`/guild/raid/damage`), **Leaderboard** (`/guild/raid/leaderboard`) and **Loops** (`/guild/raid/loops`) in that order. Each SHALL carry a localized label and one-line description in every supported locale, art or an icon, and search keywords including "gr" and "guild raid". The page header SHALL show the active page's label and description, and on mobile the section tabs SHALL list the group's pages. The group follows the section's existing last-visited-child, breadcrumb and document-title rules. Slice 6 adds its remaining pages to the same group.

#### Scenario: Active page

- **WHEN** a member is on `/guild/raid/loops`
- **THEN** the Guild section menu marks Loops as active under Guild Raid, and the mobile section tabs show Damage, Leaderboard and Loops

#### Scenario: Search

- **WHEN** a member searches "leaderboard"
- **THEN** the Guild Raid Leaderboard is among the results, with "Guild Raid" as its breadcrumb
