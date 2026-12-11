# guild-performance-performance Specification

## Purpose

The Guild Raid Performance page: who hits above or below the guild average, on which bosses, for the whole guild, one player, or the caller alone.

## Requirements

### Requirement: Performance compares players on four charts

At Whole guild with no player selected, Performance SHALL show four charts, two across on desktop, each one bar per player in the summary's `players` sorted high to low, faint gridlines at round steps labelled under the bars, and a printed label per bar. PI, Average and Total SHALL grow each bar from a dashed centre line at the baseline by the player's difference from it (right above, left below, as in V1), the chart reaching the largest difference either way and at least ±20%; Max % SHALL grow from zero with no baseline line:

| Chart                       | Value                             | Baseline                              | Label          | Bar colour       |
| --------------------------- | --------------------------------- | ------------------------------------- | -------------- | ---------------- |
| Performance Index           | `pi`                              | 1.00                                  | "1.17 (+17%)"  | band of `pi` − 1 |
| Average damage vs guild     | `averageDamage`                   | `overall.averageDamage`               | "1.42M (+9%)"  | band of the %    |
| Total damage vs fair share  | `damage`                          | fair share                            | "38.20M (−4%)" | band of the %    |
| Max damage (% of guild max) | `maxDamage` ÷ `overall.maxDamage` | none; the key reads "guild max 2.11M" | "86%"          | neutral          |

Fair share SHALL be the sum of every row's `damage` divided by the number of rows. Bands are the shell's: ≥ +20% above, within ±20% around, < −20% below. A player whose `pi` is null SHALL be left out of every chart, not drawn at zero. With fewer than 2 players left, the charts SHALL be replaced by "Not enough players to compare". The toolbar's count SHALL read "N players · H hits" from `overall` ("non-kill hits" while killing blows are excluded). "PI" SHALL carry an "About PI" info popover, wherever a PI shows (the PI line, the PI chart's baseline, one player's view, the member view): what it compares (each hit against the guild's average on the same boss and rarity), an example ("A 1.5M hit where the guild averages 1.2M scores 1.25"; 1.00 is the guild average) and that it follows the filters. The Average chart's baseline SHALL carry an "About average damage" popover: a player's total damage in the filters over their hits against everyone's damage over everyone's hits, an example ("30M from 20 hits is a 1.5M average. Against a guild average of 1.2M that is +25%"), and that unlike PI it does not weigh bosses, so it reads as raw damage per token. The Total chart's fair-share baseline SHALL carry an "About fair share" popover: the guild's total damage in the filters split evenly between the players who hit, an example ("With 400M damage from 25 players, fair share is 16M"), and that total damage grows with tokens used, so it reads beside PI. Gridlines SHALL fall at round steps (1, 2, 2.5 or 5 × a power of ten): on the centred charts about two a side, mirrored, labelled as PI ("0.50 1.00 1.50") or as % against the baseline ("−50% 0% +50%"); on Max % about four, labelled "25% 50% 75% 100%". One player's per-boss charts SHALL follow the same: average per encounter centred on the guild average, max per encounter from zero without a baseline. Each chart SHALL be a list with a sentence label whose rows are buttons (see one player's view), and every value SHALL also be printed.

Assumption: the guild average per boss and rarity, and so PI, comes from the API's summary for the same filter; the page computes only fair share, percentages and max %.

#### Scenario: Worked example

- **GIVEN** a summary with `overall.averageDamage` 1,300,000 and `overall.maxDamage` 3,000,000, and rows A (`pi` 1.17, average 1,420,000, damage 38,200,000, max 2,580,000) and B (`pi` 0.83, average 1,180,000, damage 41,400,000, max 3,000,000)
- **WHEN** a Whole guild caller opens Performance
- **THEN** fair share is (38,200,000 + 41,400,000) ÷ 2 = 39,800,000; the PI chart reads A "1.17 (+17%)" around, B "0.83 (−17%)" around; average reads A "1.42M (+9%)", B "1.18M (−9%)"; total reads B "41.40M (+4%)" above A "38.20M (−4%)"; max reads B "100%" above A "86%"

#### Scenario: One player

- **GIVEN** a filter with hits from one player only
- **WHEN** a Whole guild caller opens Performance
- **THEN** the charts read "Not enough players to compare"

### Requirement: Performance breaks each player down by boss

Below the charts at Whole guild SHALL sit "Per-player boss breakdown" with a Breakdown switch and the key "Green ≥ +20% of guild avg · Amber within ±20% · Red < −20%":

- **By token efficiency** (default): a row per player, ordered as the PI chart, holding a chip per enemy they hit (encounter icon, name, signed % of their per-enemy `pi` − 1, band colour), best first.
- **By encounter order**: the same rows, chips in fight order.
- **Per boss/prime**: a row per enemy in fight order, with three columns (≥ +20%, ±20%, < −20%) listing the players in each band; on desktop a table with those column headers.

The first 8 rows SHALL show, then "Show all N players" (or "Show all N encounters"); once all show, "Show the first 8" SHALL fold them back, and changing the mode SHALL return to the first 8.

#### Scenario: Chips best first

- **GIVEN** a player whose per-enemy `pi` is 0.70 on Mortarion, 1.30 on Magnus and 1.00 on Ghazghkull
- **WHEN** the breakdown is By token efficiency
- **THEN** their chips read Magnus +30% (green), Ghazghkull 0% (amber), Mortarion −30% (red)

### Requirement: Performance opens one player's view

At Whole guild the toolbar SHALL hold a Player select ("Whole guild" or one player in `players`), kept in the URL as `pp`. With a player chosen, the page SHALL show a summary bar (label, PI, hits, rank by PI as "3rd of 24", "Back to whole guild"), then two per-boss charts, one bar per enemy the player hit, in fight order: "Average damage vs guild (per boss/prime)", the player's per-enemy `averageDamage` against that enemy's guild average as baseline, and "Max damage (% of guild max per boss/prime)", their per-enemy `maxDamage` ÷ the enemy's `maxDamage`. A hit strip SHALL plot each of the player's hits in the filter from the hits read as a dot at its damage ÷ its enemy's guild average − 1 on a −50% to +100% axis (values outside clamped to the ends), with the 0% line labelled "Guild average"; killing blows, when included, are hollow dots. A `pp` naming no player in `players` SHALL be dropped. Each bar in the four charts (desktop) or the ranked list (mobile), and each player's row in the breakdown (desktop, the name in plain text) or an "Open <name>" link in its expanded row (mobile), SHALL be a button that chooses that player, as the Player select does, and scrolls to the top; a bar's button name gives the player and the printed value ("Open Varro: 1.17 (+17%)"). A clickable bar or breakdown row SHALL be a pressable surface (the shared hover, press and focus ring), at least 48px tall on a touch screen, and the caller's highlighted row SHALL use the same padded band. Each row's accessible name SHALL say it opens that player; no how-to line SHALL show above the charts.

Opening a player from Whole guild SHALL add a browser history entry, so the browser's Back returns to Whole guild; "Back to whole guild" SHALL do the same (going back), and either SHALL restore Whole guild's scroll position and the breakdown's mode and Show all. Switching to another player, and every other view change, SHALL replace the entry and, unless it only switches player, drop the history mark, so a later "Back to whole guild" keeps it instead of going back to the entry from before it; a change that closes the player on the way (excluding them, or a filter that leaves them out) SHALL replace it with Whole guild, keeping that change, not go back. The hit strip SHALL show a loading state until the hits read succeeds, and an error with Retry if it fails, beside the charts from the summary.

#### Scenario: Opening a player from a bar

- **GIVEN** Whole guild and the PI chart
- **WHEN** the caller clicks a player's bar
- **THEN** the URL gains `pp` with that player's id and their view opens, as if picked in the Player select

#### Scenario: Hit strip position

- **GIVEN** a chosen player's hit of 1,500,000 on an enemy whose guild average is 1,000,000, and one of 2,400,000 on the same enemy
- **WHEN** their view opens
- **THEN** the first dot sits at +50% and the second at the +100% end

### Requirement: Performance excludes players at Whole guild

At Whole guild the Filters panel SHALL hold Exclude players: a checkbox list of the season's players (searchable past 8), counted as one filter in the panel's badge and cleared by its Clear filters, kept in the URL as `px` and sent to the summary and hits reads as `excludedPlayers`, so the guild averages, PI and every chart recompute without them. The count SHALL read "· N excluded" after it. Excluding the selected player SHALL clear `pp`. A `px` value that is not a well-formed player id SHALL be dropped from the view, so a hand-edited link never sends the API one it refuses. Exclusion SHALL apply on Performance only: other pages leave `px` out of their reads.

#### Scenario: Excluding a low hitter

- **GIVEN** players A, B and C, where C's hits pull the guild average down
- **WHEN** a Whole guild caller excludes C
- **THEN** the URL gains `px=<C>`, C leaves every chart and the breakdown, and A's and B's PI are recomputed by the API

### Requirement: Performance follows the level

| Level                      | What Performance shows                                                                                                                                                                                                                                                        |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Whole guild                | Everything above                                                                                                                                                                                                                                                              |
| Own hits and guild totals  | The member view: the caller's `pi` as one large number on a 0.5–1.5 band scale with a 1.00 mark, their per-enemy average bars against the guild average, their hit strip, and "Other players are hidden by your guild's settings". No Player select, no Exclude, no breakdown |
| Own hits only              | The member view without max figures                                                                                                                                                                                                                                           |
| Guild totals (unconfirmed) | The guild's average per enemy in fight order, with the unconfirmed banner                                                                                                                                                                                                     |
| No access                  | The shared no-access state                                                                                                                                                                                                                                                    |

`pp` and `px` SHALL be dropped from the URL below Whole guild and never sent.

#### Scenario: Member

- **GIVEN** a confirmed Member at Own hits and guild totals with `pi` 1.09
- **WHEN** they open Performance
- **THEN** they see "1.09" in the around band on the scale, their per-boss bars and hit strip, and no other player

#### Scenario: Shared link with exclusions

- **GIVEN** a Member opening a Leader's link with `pp` and `px`
- **WHEN** the page loads
- **THEN** both keys leave the URL and the reads carry no `excludedPlayers`

### Requirement: Performance on mobile is a switcher and ranked list

On mobile, the toolbar SHALL wrap the Player select under Season and Filters, and the four charts SHALL become a 4-way switcher (PI · Avg · Total · Max %) over one ranked list: rank, label, value and a thin bar with the baseline. The breakdown SHALL be one expandable row per player (or per enemy in Per boss/prime) showing its chips when opened. One player's view and the member view SHALL stack their blocks at full width.

#### Scenario: Switching charts

- **WHEN** a Whole guild caller on a phone picks "Total" in the switcher
- **THEN** the list ranks players by damage with the fair-share line and "−4%"-style labels

### Requirement: Performance has tour steps

The Guild Raid tour SHALL add Performance steps after the shell's: the charts (or the member scale), the breakdown, the Player select and Exclude players, on desktop and mobile; steps whose target is not rendered at the caller's level SHALL be skipped.

#### Scenario: Member tour

- **WHEN** a Member plays the tour on Performance
- **THEN** the breakdown, Player select and Exclude steps are skipped
