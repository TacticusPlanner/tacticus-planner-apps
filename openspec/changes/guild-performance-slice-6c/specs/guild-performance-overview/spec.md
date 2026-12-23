## Purpose

The guild Overview answers "where are we in the raid right now, and who should hit next?" It puts the current boss above the guild's readiness, for the people who direct the guild during a live season.

## ADDED Requirements

### Requirement: The Overview shows the current boss and its primes

The Overview at `/guild/raid/overview` SHALL ignore the shell's season and filters. It SHALL open with a Current boss card from `GET guild/raid-status`: a header with the rarity icon, the rarity and set ("Legendary 4"), the guild's tag and name, and "Season 114 · 386 hits logged"; then three equal panels, the left prime, the boss and the right prime; below 1280px the boss is on its own row above the two primes, so the modifier icons have room.

- **Boss panel:** a 96px portrait, the name, an HP bar with remaining and maximum HP, and the status. When the boss has not been hit since the last kill, the panel SHALL be titled "Next boss", show full HP and say "Ghazghkull killed at 14:02" from `lastDefeated`, with the date added when it was not today.
- **Prime panel:** the portrait, the name, an HP bar, and "Killed" at 0 HP or "Not started" at full HP. Its modifiers SHALL divide the HP bar into segments with clear borders, each ending at the HP where its modifier activates, with the HP figures inside the bar and the modifier's icon above the middle of its segment: the game's icon of the stat, ability or unit it weakens, in full colour until it activates, then grey with a check mark. The text of the next modifier to activate SHALL show below the bar. Hovering, focusing or tapping an icon SHALL show the game's text for the modifier, and that it is active or the HP at which it activates. A prime without modifiers SHALL show no icons. A prime whose HP is unknown SHALL show "HP unknown" and no bar, with its icons in a row in the order they activate.

The hit count SHALL come from the live season's totals, and be left out when the caller's level withholds them.

#### Scenario: A living boss

- **GIVEN** season 114 on Legendary set 4, the boss at 21.4M of 37.5M HP, the left prime dead and the right prime at full HP
- **WHEN** a Leader opens the Overview
- **THEN** the boss panel shows its HP bar and values, the left prime reads "Killed" and the right "Not started", each with its modifiers

#### Scenario: After a kill

- **GIVEN** a status whose boss is upcoming, with Ghazghkull defeated at 14:02 today
- **WHEN** a Leader opens the Overview
- **THEN** the centre panel is titled "Next boss", shows full HP and reads "Ghazghkull killed at 14:02"

#### Scenario: A modifier's text

- **GIVEN** a prime with 800K HP and a modifier taking 15% of the boss's damage at 400K HP
- **WHEN** the user hovers or taps the damage icon in the segment above 400K HP
- **THEN** a hint reads "Damage -15%" and says whether it is active or at what HP it activates

### Requirement: The Overview says what the guild's bombs can kill

Under the HP bar of the boss and of each prime with known HP above 0, the Current boss card SHALL show "Bomb kill chance: 87%": the chance that `bombsReady` bombs do at least the remaining HP, each an even roll from `bombDamage.lowest` to `bombDamage.highest`. When it is above 0, a second line SHALL give the same for `activeNow.bombsReady`. Each target is judged on its own, as if every bomb went there.

- Percentages are whole. "100%" SHALL mean that even the weakest hits are enough, and "0%" that the strongest are not; between them the figure SHALL read ">99%" and "<1%" at the ends.
- From 90% the figure SHALL be green.
- Hovering, focusing or tapping it SHALL show how many bombs the target takes, from only the strongest hits to only the weakest, and the damage range of one bomb.

Without `bombDamage` or totals the chances SHALL be left out. What the bombs do together is on the Bombs available tile (see `guild-performance-readiness`).

#### Scenario: Kill chance

- **GIVEN** 9 bombs ready doing 14,000 to 18,000 each, 4 of them with players usually active now, a prime at 20,000 HP, another at 140,000 and the boss at 21.4M
- **WHEN** a Leader opens the Overview
- **THEN** the first prime reads 100% for both, the second 87% and 0%, and the boss 0%

### Requirement: The Overview handles the time between seasons

When the raid status has no active season, the card SHALL read "No boss data yet" with a link "See Season 114's final summary" for the newest final season. The link SHALL open the Leaderboard on that season, or Your overview when the Leaderboard is hidden from the caller's role. Without a final season there SHALL be no link. The readiness tiles and roster SHALL stay, because tokens keep regenerating.

When the status cannot be read, the card SHALL show an error with Retry, and the rest of the page SHALL still work.

#### Scenario: Between seasons

- **GIVEN** no active season, and season 114 as the newest final one
- **WHEN** an Officer opens the Overview
- **THEN** the card reads "No boss data yet" with a link to season 114's Leaderboard, and the tiles and roster show below

#### Scenario: The guild's raid was never read

- **GIVEN** a guild whose raid status answers that there is no observation yet
- **WHEN** a Leader opens the Overview
- **THEN** the card reads "No boss data yet" without a link, and Refresh stays available

### Requirement: The Overview shows readiness with a comp filter

Below the boss card, the Overview SHALL show the readiness tiles and roster, with the states, order, countdowns, freshness line and levels (see `guild-performance-readiness`). The roster SHALL show 10 rows, then "Show N more".

At Whole guild, a "Who has used" row of round buttons SHALL sit above the roster: one per raid comp that at least one row has in `compIds`, in the catalog's order, each with the comp's icon and an accessible name. Picking one SHALL narrow the roster to the players who have used it, and picking it again SHALL clear it. One comp can be picked at a time. The tiles SHALL NOT follow the filter. The row SHALL say that it covers the two newest seasons, and SHALL be left out when no row has a comp.

A pick that no row matches any more, after new data, SHALL show "No player has used this comp" with Clear. The pick SHALL be kept while the page is open and SHALL NOT be in the URL.

#### Scenario: Picking a comp

- **GIVEN** 24 rows of which 5 have used Neuro
- **WHEN** a Leader picks Neuro
- **THEN** the roster shows those 5, capped first, and the tiles do not change
- **AND** picking Neuro again shows the whole roster

#### Scenario: Nobody matches

- **GIVEN** a Leader who picked a comp
- **WHEN** a refresh returns a roster in which no row has it
- **THEN** the roster reads "No player has used this comp" with Clear

#### Scenario: No comps recorded

- **GIVEN** a guild without stored hits
- **WHEN** a Leader opens the Overview
- **THEN** the comp row is absent

### Requirement: The Overview on mobile

On mobile the boss panel SHALL come first at full width, then the two primes below each other at full width, so their modifier icons can be tapped, then the tiles, the comp buttons in one row that scrolls sideways within itself, and the compact roster rows. The page itself SHALL NOT scroll sideways at 390px.

#### Scenario: Phone

- **WHEN** a Leader opens the Overview at 390px
- **THEN** the boss is above the two primes, and only the comp row can scroll sideways

### Requirement: The Overview has tour steps

The Guild Raid tour SHALL add Overview steps after the shell's, on desktop and mobile: the current boss, the readiness tiles, the "Hide my readiness" link, the comp filter and the roster. A step whose target is not shown SHALL be skipped.

#### Scenario: Tour without comps

- **GIVEN** a guild without stored hits
- **WHEN** a Leader plays the tour on the Overview
- **THEN** it visits the boss card, the tiles and the roster, and skips the comp filter
