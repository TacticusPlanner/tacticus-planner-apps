## ADDED Requirements

### Requirement: Damage opens on a season totals line

The Damage tab SHALL answer "How hard did each of us hit, and with what?". Its first line SHALL show the summary's `totals`: battle damage (compact), battle hits, bombs and main-boss kills, captioned "Whole season, ignores filters". It SHALL offer "Copy season summary", which copies a text summary for Discord. The text has one line per rarity in the filter, e.g. "Season 114 · Legendary: 38 hits · avg 1.42M · best 3.10M (Varro)", with two-decimal figures. Below Whole guild the best hit's name reads "Guildmate", or "you" for the caller. At Own hits only, `totals` is null, so the line SHALL be left out, and the copied text holds only the caller's own figures.

#### Scenario: Copy

- **WHEN** an Officer presses "Copy season summary"
- **THEN** the text is on the clipboard and a "Copied" toast shows, or "Could not copy" when the browser refuses

### Requirement: An encounter list selects what the detail shows

A 300px list SHALL show "All encounters" first and selected by default. Then each boss of the filter follows in fight order (the summary's `enemies` order), with its primes indented under it by `bossId`. Each row SHALL show the encounter icon (bordered in its slot colour), name, rarity and set, hits, and guild average. Selecting a row SHALL set `encounter` (`<unitSetId>:<Difficulty>`). At Own hits only, rows show only the guild average.

#### Scenario: Prime under its boss

- **GIVEN** a filter with `enc=all` covering Legendary Magnus and its left prime
- **WHEN** the list is shown
- **THEN** the left prime's row sits indented under Magnus's row

### Requirement: The detail panel shows the selection's stats, spread and hits

For the selection, a detail card SHALL show: a 48px icon; the title; "Legendary 3 · Boss · 31.00M HP"; a capture button; four stats (Hits, Players, Guild avg per hit, Best hit) from the selected enemy, or from `overall` for All encounters; and a best-hit row (player, team strip or "Team hidden", damage). It SHALL show a spread with a dot per hit on a 0–max axis, a dashed guild-average line, and dots coloured by band against that hit's encounter average. Then a hit table:

- All encounters: "Every hit", newest first, the target under each player name, virtualised over the whole season (15-row viewport, sticky header).
- One encounter: "Hits on <name>", sorted by damage, top 10 with "Show all N hits".

Columns: Player · target, Comp (six 18px icons), Time, Damage (full, band-coloured), vs avg, HP left. Every column but Comp SHALL sort. A hit without units shows "No team recorded".

#### Scenario: Worked example of a row

- **GIVEN** a hit by Varro of 2,104,000 on Legendary `guildBossAvatarMagnus` that left 18,720,000 of 31,000,000 HP, where the guild average on that encounter is 1,420,000
- **WHEN** the hit table shows it
- **THEN** Damage reads "2,104,000", vs avg reads "+48%" (2,104,000 / 1,420,000 = 1.4817) in the above band, and HP left reads "18.72M/31.00M" with the bar 60% full (18,720,000 / 31,000,000 = 0.6039)

### Requirement: Damage follows the level

Damage SHALL show, per level:

| Level                      | Damage shows                                                                                                                                                                                                          |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Whole guild                | everything, every name and team; the player picker narrows spread and table                                                                                                                                           |
| Own hits and guild totals  | guild stats; the best player reads "Guildmate" unless it is the caller; the spread and table show the caller's hits only, with "N other members' hits are hidden", where N is the selection's hits minus the caller's |
| Guild totals (unconfirmed) | guild stats and the amber banner; the table is replaced by "Your own hits appear once a leader confirms your account"                                                                                                 |
| Own hits only              | no totals line; the stats read Your hits · Your avg · Guild avg · Your best; no best-hit row; the list counts the caller's hits                                                                                       |

#### Scenario: Member's hidden count

- **GIVEN** a confirmed Member with 4 of the 38 hits on Legendary Magnus
- **WHEN** they select Magnus
- **THEN** the table lists their 4 hits and reads "34 other members' hits are hidden"

#### Scenario: Member who has not hit

- **WHEN** a Member selects an encounter they never hit
- **THEN** the table reads "You haven't hit this encounter this season."

### Requirement: Damage on mobile is a stacked flow

On mobile, Damage SHALL stack: totals as a 4-up strip; the encounter picker as a horizontal card scroller with "All" first; the detail card; then hit cards (damage and vs avg, player, target, time) with "Load more hits".

#### Scenario: On mobile

- **WHEN** a member opens Damage on a 390px screen
- **THEN** encounters scroll sideways as cards and hits show as cards, not a table

### Requirement: Edge values read as missing

An encounter whose every hit is a kill SHALL not be listed while kills are excluded, because the summary lists only encounters with hits in the filter; any figure the API leaves out SHALL read "—". A label longer than its column SHALL truncate with an ellipsis and show in full on hover.

#### Scenario: Only kills

- **GIVEN** an encounter whose only hits are kills, with kills excluded
- **WHEN** the list is shown
- **THEN** the encounter is not in it, and including kills brings it back
