## MODIFIED Requirements

### Requirement: An encounter list selects what the detail shows

A 300px list SHALL show "All encounters" first and selected by default. Then each boss of the filter follows, the highest set first (Mythic 3, Mythic 2, Mythic 1, Legendary 5, …), with its primes indented under it, left then right. Each row SHALL show the encounter icon (bordered in its slot colour), name, rarity and set, hits, and guild average. Selecting a row SHALL set `encounter` to the enemy's position (`<Difficulty>:<set>:<encounterIndex>`), so two primes with the same unit are two rows. At Own hits only, rows show only the guild average.

#### Scenario: Prime under its boss

- **GIVEN** a filter with `enc=all` covering Legendary Magnus and its left prime
- **WHEN** the list is shown
- **THEN** the left prime's row sits indented under Magnus's row

#### Scenario: Highest set first

- **GIVEN** a filter covering Legendary 4 and 5 and Mythic 1 to 3
- **WHEN** the list is shown
- **THEN** the bosses read Mythic 3, Mythic 2, Mythic 1, Legendary 5, Legendary 4 under "All encounters"

## ADDED Requirements

### Requirement: The hit list shows the target when it spans encounters

When the selection's hits cover more than one encounter (All encounters, or an encounter whose filter still spans several), the hit table SHALL show a sortable "Target" column after "Player": the encounter icon (bordered in its slot colour), the encounter name, and its rarity and set. Sorting by it SHALL order by rarity, then set, then the boss before its primes. The "Player" column SHALL hold only the player, and the team SHALL be the compact strip: 32px portraits, each overlapping the one before by 12px (132px), so the table fits from 51rem. This is a deliberate exception to the 40px row portrait (style guide rule 6) for this table only; each portrait still lifts and names itself on hover, focus or touch. A hit card SHALL show the same as a line with a small encounter icon, the name, rarity and set, and the time. With one encounter, which the list's title already names, the table SHALL have no Target column.

#### Scenario: All encounters

- **GIVEN** a Whole guild caller whose hits in the filter fall on Belisarius and Mortarion
- **WHEN** they open Damage with All encounters
- **THEN** the hit table has a Target column showing each hit's encounter icon, name, and rarity and set

#### Scenario: One encounter

- **GIVEN** a caller who selects Legendary 5 Belisarius in the encounter list
- **WHEN** the hits are shown
- **THEN** the table has no Target column

### Requirement: The hit list filters by player, target, time and team

The Damage hit list SHALL filter in the browser, never changing the summary's figures. The table headers Player, Target, Time and Team SHALL each carry a filter button opening a picker; the card list, which has no headers, SHALL show the same pickers as labelled buttons above the cards. Player SHALL list the players in the selection and show only at Whole guild with more than one player; Target SHALL show only when the selection covers more than one encounter, listing each with its icon; Team SHALL list every hero and Machine of War in the selection with its icon. Player and Target keep a hit by any picked value, Team keeps a hit whose team holds every picked unit, and Time keeps hits completed between "From" and "Until", with "Last 24 hours" and "Last 7 days" shortcuts. A list over 8 choices SHALL have a search box.

While any filter is set, the list SHALL say "Showing N of M hits", show each filtered column as a removable chip, offer "Clear all", and say that the filters narrow the list and its spread while the figures above cover every hit. The spread SHALL show only the listed hits. A filter matching no hit SHALL say so. The filters SHALL be kept in the URL (`hp`, `ht`, `hu`, `from`, `until`), so they survive picking another encounter and a shared link.

#### Scenario: Filter by a hero

- **GIVEN** a Whole guild caller on Damage with 710 hits in the selection
- **WHEN** they pick Abaddon in the Team filter
- **THEN** the list and spread show the 167 hits whose team holds Abaddon, with "Showing 167 of 710 hits" and a "Team with Abaddon" chip, and the stat tiles are unchanged

#### Scenario: Clear all

- **GIVEN** a hit list filtered by player and time
- **WHEN** the caller presses "Clear all"
- **THEN** every hit shows again and the URL no longer carries the filters
