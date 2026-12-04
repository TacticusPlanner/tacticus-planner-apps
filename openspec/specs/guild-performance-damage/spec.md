# guild-performance-damage Specification

## Purpose

The Damage tab of Guild Raid performance: the season's totals, a detail panel for the selected member or encounter, and the season's hit list, limited by the caller's raid access level.

## Requirements

### Requirement: Damage opens on a season totals line

The Damage tab SHALL answer "How hard did each of us hit, and with what?". Its first line SHALL show the summary's `totals`: battle damage (compact), battle hits, bombs and main-boss kills, captioned "Whole season, ignores filters". It SHALL offer "Copy season summary", which copies a text summary for Discord. The text has one line per rarity in the filter, e.g. "Season 114 · Legendary: 38 hits · avg 1.42M · best 3.10M (Varro)", with two-decimal figures. Below Whole guild the best hit's name reads "Guildmate", or "you" for the caller. At Own hits only, `totals` is null, so the line SHALL be left out, and the copied text holds only the caller's own figures.

#### Scenario: Copy

- **WHEN** an Officer presses "Copy season summary"
- **THEN** the text is on the clipboard and a "Copied" toast shows, or "Could not copy" when the browser refuses

### Requirement: The detail panel shows the selection's stats, spread and hits

The selection is every encounter in the view, or the one encounter the hit list's Target filter picks. For it, a detail card SHALL show: the header (for one encounter its icon, name and "Legendary 3 · Boss"; otherwise "All encounters", or the picked combination's icons and names; see "The hit list filters by player, target, time and team"); a capture button; four stats (Hits, Players, Guild avg per hit, Best hit) from the selected enemy, or from `overall` for every encounter, unless the hit list's filters make them follow the listed hits; and a best-hit row (player, team strip or "Team hidden", damage). It SHALL show a spread with a dot per hit on a 0–max axis, a dashed guild-average line, and dots coloured by band against that hit's encounter average, at full opacity. While other players' dots are on the spread, the caller's SHALL be larger, drawn on top and ringed in the text colour behind a card-coloured gap; when every dot is the caller's they SHALL stay plain. Encounter icons SHALL carry no slot colour; the slot colours stay on Loops' bars, which have a legend. Then a hit table:

- Every encounter: "Every hit", newest first, virtualised over the whole season (15-row viewport, sticky header).
- One encounter: "Hits on <name>", sorted by damage, top 10 with "Show all N hits".

Columns: Player, Target (when the view covers more than one encounter), Team, Time, Damage (full, band-coloured), vs avg, HP left. Every column but Team SHALL sort. A hit without units shows "No team recorded".

#### Scenario: Worked example of a row

- **GIVEN** a hit by Varro of 2,104,000 on Legendary `guildBossAvatarMagnus` that left 18,720,000 of 31,000,000 HP, where the guild average on that encounter is 1,420,000
- **WHEN** the hit table shows it
- **THEN** Damage reads "2,104,000", vs avg reads "+48%" (2,104,000 / 1,420,000 = 1.4817) in the above band, and HP left reads "18.72M/31.00M" with the bar 60% full (18,720,000 / 31,000,000 = 0.6039)

### Requirement: Damage follows the level

Damage SHALL show, per level:

| Level                      | Damage shows                                                                                                                                                                                                          |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Whole guild                | everything, every name and team; the hit list's Player filter narrows the list, the spread and the figures                                                                                                            |
| Own hits and guild totals  | guild stats; the best player reads "Guildmate" unless it is the caller; the spread and table show the caller's hits only, with "N other members' hits are hidden", where N is the selection's hits minus the caller's |
| Guild totals (unconfirmed) | guild stats and the amber banner; the table is replaced by "Your own hits appear once a leader confirms your account"                                                                                                 |
| Own hits only              | no totals line; the stats read Your hits · Your avg · Guild avg · Your best; no best-hit row; the list counts the caller's hits                                                                                       |

#### Scenario: Member's hidden count

- **GIVEN** a confirmed Member with 4 of the 38 hits on Legendary Magnus
- **WHEN** they pick Magnus in the Target filter
- **THEN** the table lists their 4 hits and reads "34 other members' hits are hidden"

#### Scenario: Member who has not hit

- **WHEN** a Member has no hit in the season
- **THEN** the list reads "You haven't hit this encounter this season."

### Requirement: Damage on mobile is a stacked flow

On mobile, Damage SHALL stack: totals as a 4-up strip; the detail card; then the hit list's filter buttons and hit cards (damage and vs avg, player, target, time) with "Load more hits".

#### Scenario: On mobile

- **WHEN** a member opens Damage on a 390px screen
- **THEN** hits show as cards, not a table, with the filters as labelled buttons above them

### Requirement: Edge values read as missing

An encounter whose every hit is a kill SHALL not be listed while kills are excluded, because the summary lists only encounters with hits in the filter; any figure the API leaves out SHALL read "—". A label longer than its column SHALL truncate with an ellipsis and show in full on hover.

#### Scenario: Only kills

- **GIVEN** an encounter whose only hits are kills, with kills excluded
- **WHEN** the list is shown
- **THEN** the encounter is not in it, and including kills brings it back

### Requirement: The hit list shows the target when it spans encounters

When the view's hits cover more than one encounter, the hit table SHALL show a sortable "Target" column after "Player": the encounter icon (round, without a slot colour), the encounter name, and its rarity and set. Sorting by it SHALL order by rarity, then set, then the boss before its primes. The "Player" column SHALL hold only the player, and the team SHALL be the compact strip: `portrait-xs` (32px) portraits, each overlapping the one before by 12px (132px), the ramp's step for units in an overlapped group in a row, so the table fits from 51rem; each portrait still lifts and names itself on hover, focus or touch. A hit card SHALL show the same as a line with a small encounter icon, the name, rarity and set, and the time. When the whole view covers one encounter, the table SHALL have no Target column.

#### Scenario: All encounters

- **GIVEN** a Whole guild caller whose hits in the filter fall on Belisarius and Mortarion
- **WHEN** they open Damage with All encounters
- **THEN** the hit table has a Target column showing each hit's encounter icon, name, and rarity and set

#### Scenario: One encounter

- **GIVEN** a view whose filters cover only Legendary 5 Belisarius
- **WHEN** the hits are shown
- **THEN** the table has no Target column

### Requirement: The hit list filters by player, target, time and team

The Damage hit list SHALL filter in the browser, from the hits the caller may read; no filter is sent to the API. The table headers Player, Target, Time and Team SHALL each carry a filter button opening a picker; the card list, which has no headers, SHALL show the same pickers as labelled buttons above the cards. Player SHALL list the players in the selection and show only at Whole guild with more than one player; Target SHALL show only when the selection covers more than one encounter, listing each with its icon; Team SHALL list every hero and Machine of War in the selection with its icon. Player and Target keep a hit by any picked value, Team keeps a hit whose team holds every picked unit, and Time keeps hits completed between "From" and the end of the "Until" minute, with "Last 24 hours" and "Last 7 days" shortcuts. A list over 8 choices SHALL have a search box.

While any filter is set, the list SHALL say "Showing N of M hits", show each filtered column as a removable chip, offer "Clear filters", and the spread SHALL show only the listed hits. The figures above SHALL follow the filters where the browser holds the hits they need: at Whole guild the four stats, the best hit (with its team and player) and the spread's average line SHALL be computed from the listed hits, and when the Player filter picks players, the average and best tiles SHALL read "Avg per hit · <player or N players>" and "Best hit · …" with the guild's figures under them ("Guild 692.96K · +46%", band-coloured, and "Guild best 2.65M"), the guild being every hit that passes the other filters, and the spread's average line SHALL be that guild average; at Own hits only, the caller's hits, average and best SHALL be, while the guild average stays the summary's; at the levels between, which read only the caller's own hits, the guild figures SHALL stay the summary's. An info popover beside the count, "What these filters change", SHALL say which of these applies. A filter matching no hit SHALL say so. The filters SHALL be kept in the URL (`hp`, `ht`, `hu`, `from`, `until`), so they survive a season change and a shared link. When the Target filter picks exactly one encounter, the detail above the list SHALL show that encounter: its icon, name, "Legendary 3 · Boss" caption, its own four stats and best hit, and the list titled "Hits on <name>", by damage. Otherwise the detail SHALL cover every encounter in the view, and its header SHALL read "All encounters" with "N encounters · Mythic 1–3, Legendary 4–5" when no target is picked; when two or more are picked it SHALL instead show those encounters, highest set first, as up to five overlapping round icons and "+N", up to three names and "+N", and the same count line; and the note SHALL say the figures cover every hit, or every hit on the one picked target.

#### Scenario: Until takes the whole minute

- **GIVEN** a hit completed at 12:30:40, which the list shows as 12:30
- **WHEN** the caller sets "Until" to 12:30
- **THEN** the hit stays in the list

#### Scenario: Filter by a hero

- **GIVEN** a Whole guild caller on Damage with 710 hits in the selection
- **WHEN** they pick Abaddon in the Team filter
- **THEN** the list and spread show the 167 hits whose team holds Abaddon, with "Showing 167 of 710 hits" and a "Team with Abaddon" chip, and the stats read 167 hits, those hits' players, their average and their best hit

#### Scenario: Clear filters

- **GIVEN** a hit list filtered by player and time
- **WHEN** the caller presses "Clear filters"
- **THEN** every hit shows again and the URL no longer carries the filters

#### Scenario: Figures between the levels

- **GIVEN** a Member at "Your hits + guild totals" with a time filter set
- **WHEN** they look at the stats above the list
- **THEN** the guild figures are the summary's, and the note says the filters narrow the list and its spread

#### Scenario: A picked player against the guild

- **GIVEN** a Whole guild caller on Damage
- **WHEN** they pick one player in the Player filter
- **THEN** the average tile reads that player's average with "Guild <average> · <difference>" under it, and the best tile that player's best with "Guild best <best>" under it
