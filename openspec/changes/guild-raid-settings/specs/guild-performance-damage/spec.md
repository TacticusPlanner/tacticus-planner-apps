## REMOVED Requirements

### Requirement: An encounter list selects what the detail shows

**Reason**: The hit list's Target filter now picks encounters, with each one's icon, so the 300px list beside the detail (and its sideways picker on phones) only took width from the hit table. The design may return in the overviews.

**Migration**: Picking exactly one encounter in the Target filter shows that encounter's detail. A link with `encounter=<Difficulty>:<set>:<encounterIndex>` opens with that encounter as the Target filter.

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

The Damage hit list SHALL filter in the browser, from the hits the caller may read; no filter is sent to the API. The table headers Player, Target, Time and Team SHALL each carry a filter button opening a picker; the card list, which has no headers, SHALL show the same pickers as labelled buttons above the cards. Player SHALL list the players in the selection and show only at Whole guild with more than one player; Target SHALL show only when the selection covers more than one encounter, listing each with its icon; Team SHALL list every hero and Machine of War in the selection with its icon. Player and Target keep a hit by any picked value, Team keeps a hit whose team holds every picked unit, and Time keeps hits completed between "From" and "Until", with "Last 24 hours" and "Last 7 days" shortcuts. A list over 8 choices SHALL have a search box.

While any filter is set, the list SHALL say "Showing N of M hits", show each filtered column as a removable chip, offer "Clear all", The spread SHALL show only the listed hits. The figures above SHALL follow the filters where the browser holds the hits they need: at Whole guild the four stats, the best hit (with its team and player) and the spread's average line SHALL be computed from the listed hits; at Own hits only, the caller's hits, average and best SHALL be, while the guild average stays the summary's; at the levels between, which read only the caller's own hits, the guild figures SHALL stay the summary's. A note under the chips SHALL say which of these applies. A filter matching no hit SHALL say so. The filters SHALL be kept in the URL (`hp`, `ht`, `hu`, `from`, `until`), so they survive a season change and a shared link. When the Target filter picks exactly one encounter, the detail above the list SHALL show that encounter: its icon, name, "Legendary 3 · Boss" caption, its own four stats and best hit, and the list titled "Hits on <name>", by damage. Otherwise the detail SHALL cover every encounter in the view, and its header SHALL read "All encounters" with "N encounters · Mythic 1–3, Legendary 4–5" when no target is picked; when two or more are picked it SHALL instead show those encounters, highest set first, as up to five overlapping round icons and "+N", up to three names and "+N", and the same count line; and the note SHALL say the figures cover every hit, or every hit on the one picked target.

#### Scenario: Filter by a hero

- **GIVEN** a Whole guild caller on Damage with 710 hits in the selection
- **WHEN** they pick Abaddon in the Team filter
- **THEN** the list and spread show the 167 hits whose team holds Abaddon, with "Showing 167 of 710 hits" and a "Team with Abaddon" chip, and the stats read 167 hits, those hits' players, their average and their best hit

#### Scenario: Clear all

- **GIVEN** a hit list filtered by player and time
- **WHEN** the caller presses "Clear all"
- **THEN** every hit shows again and the URL no longer carries the filters

#### Scenario: Figures between the levels

- **GIVEN** a Member at "Your hits + guild totals" with a time filter set
- **WHEN** they look at the stats above the list
- **THEN** the guild figures are the summary's, and the note says the filters narrow the list and its spread
