## ADDED Requirements

### Requirement: The Guild section has a Performance child

The Guild section SHALL list **Performance** in its Guild group, after Members and before Settings, linking to `/guild/performance`. It SHALL carry the guild-raid menu art, a localized label and description ("How each member hit in the guild raid") in every supported locale, and the search keywords "raid", "damage", "leaderboard" and "loops". It SHALL be the active child for every `/guild/performance/*` path, and the page header SHALL show its description there. It follows the section's existing last-visited-child, breadcrumb and document-title rules.

#### Scenario: Active on a tab

- **WHEN** a member is on `/guild/performance/loops`
- **THEN** the Guild section menu marks Performance as active

#### Scenario: Search

- **WHEN** a member searches "leaderboard"
- **THEN** Performance is among the results
