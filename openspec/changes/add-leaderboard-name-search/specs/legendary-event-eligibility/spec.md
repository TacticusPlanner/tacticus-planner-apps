## ADDED Requirements

### Requirement: Leaderboard name search

The lane and cross-lane leaderboards' controls SHALL start with a **Search units** box (placeholder "Search by name", with a clear button while it holds text), before the cross-lane lane picker and the Filters button. A unit stays listed only when its localized name or another of its names contains the query, or a word of its faction name starts with it, ignoring case, accents and punctuation, as the Master table's search does; a blank query keeps every unit. The search SHALL combine with the shared filters, SHALL NOT be counted on the Filters button and SHALL NOT be cleared by Clear filters. Its query SHALL be shared by the three lanes and the cross-lane leaderboard, persist while on the page and reset on leaving it. When no allowed unit matches the query, the leaderboard SHALL show "No unit matches “query”." with a **Clear search** action instead of the filters' empty bodies; when matching units are all hidden by the filters, the filters' empty body SHALL show as before.

#### Scenario: Finding a unit by name

- **GIVEN** Lysander Alpha's leaderboard lists Dante among other units
- **WHEN** the user types "dánt" in Search units
- **THEN** only Dante's row is listed, still showing which objectives he meets, and the Filters button counts no active filter

#### Scenario: No unit matches the search

- **GIVEN** "Only unlocked" is on
- **WHEN** the user searches "zzz"
- **THEN** the leaderboard shows "No unit matches “zzz”." with Clear search, and pressing it empties the box and lists the units again

#### Scenario: Search and filters together

- **GIVEN** "Only unlocked" is on and Calgar is not in the synced roster
- **WHEN** the user searches "Calgar"
- **THEN** the leaderboard shows the no-unlocked body
