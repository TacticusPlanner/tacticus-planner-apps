## Purpose

The Guild Raid Tokens page answers "who spent their tokens and bombs each season, and who left them unused?" It shows the recent seasons side by side, coloured against the guild's expectations.

## ADDED Requirements

### Requirement: Tokens shows a heat table per season

Tokens at `/guild/raid/tokens` SHALL read `GET guild/raid/tokens` and ignore the shell's season and filters. It SHALL NOT wait for the summary, so a season in the URL that isn't stored doesn't stop it. On desktop it SHALL show the legend, then a **Tokens** card and a **Bombs** card, one above the other. Each card is a table:

- a sticky first column with the player's label, a "You" chip and blue tint on the caller's row (former players are left out; see "Tokens leaves former players out")
- an "Avg" column straight after the label, sticky with it, so the average stays in view while the seasons scroll
- one column per entry of `seasons`, oldest left, headed "Season 113", with the live season last and tagged "Live"

Cell values:

- A Tokens cell shows the cell's `tokens`, and a Bombs cell its `bombs`.
- An empty cell (`tokens` null: no hit recorded) has a hatched grey fill, and the legend reads "No hits recorded: not in the guild, or no attacks".
- The Avg column shows `averageTokens` and `averageBombs` with one decimal, or "—" when null. Its header and cells carry the tooltip "Average over finished seasons; the live season is left out".
- The Tokens card's note reads "Out of N per season", where N is the newest season's `tokensPerSeason`. When the served seasons differ in `tokensPerSeason`, each header shows its own "of N" instead.
- The Bombs card's note reads "Uncoloured: bombs are optional", and its cells carry no band colour.

Sorting:

- Rows SHALL sort by label by default.
- Pressing a season or Avg header SHALL sort by that column, highest first, and pressing it again lowest first. Empty cells always go last.
- The two tables share one sort, by the values of the table whose header was pressed: a Bombs header sorts by bombs. Only that header shows the sort.

Below `WholeGuild`, the caller's row (when the read returns one) SHALL be followed by a "Guild average" row from `guild`, styled as a summary row with one decimal. At Whole guild, the "Guild average" row SHALL close the table.

#### Scenario: Worked example

- **GIVEN** the API's worked example (seasons 113 and 114 final, 115 live; A `{28,3}`, `{24,2}`, `{12,1}`; B null, `{20,1}`, `{0,0}`; C, former, `{22,0}`, null, null) and a `WholeGuild` Leader
- **WHEN** they open Tokens
- **THEN** the Tokens table has columns "Avg", "Season 113", "Season 114" and "Season 115 · Live"
- **AND** A reads 26.0, 28, 24 and 12, B reads 20.0, hatched, 20 and 0, and C, a former player, has no row
- **AND** the closing "Guild average" row reads 23.5, 25.0, 22.0 and 6.0

#### Scenario: Sort by a season

- **WHEN** the Leader presses the Tokens table's "Season 114" header
- **THEN** the rows read A (24), then B (20), in both tables

#### Scenario: Sort by a Bombs column

- **GIVEN** A averages 26 tokens and 2.5 bombs, B 20 and 1.0, and a current member D 22 and 0.0
- **WHEN** the Leader presses the Bombs table's "Avg" header
- **THEN** the rows read A, B, then D, in both tables, and only the Bombs table's "Avg" header shows the sort

### Requirement: Tokens cells are coloured by band

With Colour by set to **Thresholds**, a final season's Tokens cell, and an Avg cell, SHALL be:

- green ("full spend") at `fullSpendAt` or more
- amber at `warnBelow` up to `fullSpendAt − 1`
- red under `warnBelow`

The legend SHALL read "26+ · 23–25 · under 23" for the bands in use. When `fullSpendAt` equals `warnBelow`, no cell SHALL be amber, and the amber entry SHALL leave the legend ("26+ · under 26"). When `warnBelow` is 0, the red entry SHALL leave it, as no cell can be red. The bands SHALL be clamped to each season's `tokensPerSeason`.

With Colour by set to **Gradient**, each Tokens column SHALL be coloured on a red-to-green ramp from that column's lowest to its highest value, over the non-empty cells, and all green when they are equal. The legend reads "Season low → high", and the Avg column follows the same ramp over itself.

The band text is printed in every cell, so colour is never the only signal. A cell's `aria-label` SHALL name the player, the season, the value and the band.

#### Scenario: Thresholds

- **GIVEN** bands 26 / 23
- **WHEN** final-season cells of 27, 24 and 20 render
- **THEN** they are green, amber and red

#### Scenario: Equal thresholds

- **GIVEN** bands 25 / 25
- **WHEN** cells of 25 and 24 render
- **THEN** they are green and red, and the legend reads "25+ · under 25"

### Requirement: The live season is coloured against the days played

For the live season (the newest entry of `seasons`, when it is not final; an older entry that is not final is never live), when its `startsAt` and `endsAt` are known and now is before `endsAt`, the page SHALL work out:

- M: the season's play days, the whole days from `startsAt` to `endsAt` (13)
- N: the play day, floor((now − `startsAt`) ÷ 24 h) + 1, clamped to 1…M
- T: the season's `tokenDays` (14)
- D: the days of tokens made so far, N + (T − M). The break day before the season counts, because its tokens are spent in this season, so the last play day reaches D = T.
- the pro-rated thresholds: round(`fullSpendAt` × D ÷ T) and round(`warnBelow` × D ÷ T)

`tokenDays` must also be known for this.

The live column is coloured against those thresholds. Its column SHALL carry the live edge (see "Tokens marks the live column with an edge and follows the pointer"), and its cells' tooltip SHALL read "X so far · day N of M · full spend by now: T", where T is the pro-rated `fullSpendAt`.

When the dates are null, or now is past `endsAt`, the live column SHALL use the full thresholds, and the tooltip SHALL read "X so far". Gradient mode ignores pro-rating. The pro-rated thresholds use the bands in effect (see "Players can keep their own colour bands").

#### Scenario: Day 9 of 13

- **GIVEN** bands 26 / 23, and live season 115 from 2026-12-02T10:00Z to 2026-12-15T10:00Z, read at 2026-12-10T18:00Z
- **WHEN** the live column renders
- **THEN** M = 13, N = floor(8 d 8 h ÷ 24 h) + 1 = 9, T = 14 and D = 9 + (14 − 13) = 10
- **AND** full spend is round(26 × 10 ÷ 14) = round(18.57) = 19 and warn is round(23 × 10 ÷ 14) = round(16.43) = 16
- **AND** A's 12 is red, a cell of 17 is amber, a cell of 19 is green, and A's tooltip reads "12 so far · day 9 of 13 · full spend by now: 19"

#### Scenario: Last play day

- **GIVEN** the same season, read at 2026-12-14T12:00Z
- **WHEN** the live column renders
- **THEN** N = 13, D = 14, and the thresholds are the full 26 / 23

#### Scenario: Live season without dates

- **GIVEN** a live season whose `startsAt` is null
- **WHEN** the live column renders
- **THEN** it uses 26 / 23 and its tooltip reads "12 so far"

### Requirement: Players can keep their own colour bands

The page's Settings dialog SHALL hold, after the shell's own preferences:

- **Colour by**, a segmented Thresholds · Gradient control
- **Full spend at** and **Warn below**, steppers from 0 to the newest season's `tokensPerSeason`, where Warn below never goes past Full spend at: moving Full spend at below it pulls it down

The legend SHALL stay on the page, above the tables or cards.

Colour by SHALL always save to the caller's user settings (`guildRaidTokens.colourBy`).

While the guild's `tokens.allowPersonalBands` is on:

- A stepper change SHALL save both bands to `guildRaidTokens` as the caller's own.
- "Use the guild's bands" SHALL appear while own bands are set, and clears them.
- Own bands above the season's tokens are clamped when shown.

While it is off, the steppers SHALL show the guild's bands, disabled, with "Set by your guild's leaders". Any stored own bands SHALL be ignored but kept.

Effective bands are therefore the caller's own when allowed and set, else the guild's `tokens.fullSpendAt` and `tokens.warnBelow`. Saves go out as each change happens, on the user settings' revision. A failed save SHALL put the stored values back with a toast. After a 409 the settings SHALL be read again, and any save queued behind it goes out on the revision read. Until the user settings are read, or when that read failed, the fields SHALL be disabled and nothing saved.

#### Scenario: Member tightens their own bands

- **GIVEN** a guild allowing personal bands, with bands 26 / 23
- **WHEN** a Member sets Full spend at to 27
- **THEN** their user settings store `{ fullSpendAt: 27, warnBelow: 23 }`, a 26 shows amber, and "Use the guild's bands" appears

#### Scenario: Personal bands not allowed

- **GIVEN** a guild with `allowPersonalBands` off and a Member who stored 27 / 23
- **WHEN** they open Tokens
- **THEN** the steppers show 26 / 23, disabled, with "Set by your guild's leaders", and cells use 26 / 23

### Requirement: Tokens follows the level

The page SHALL show what the read returns:

| Level                      | Body                                                                        |
| -------------------------- | --------------------------------------------------------------------------- |
| Whole guild                | every row, then the "Guild average" row                                     |
| Own hits and guild totals  | the caller's row and the "Guild average" row                                |
| Own hits only              | the same as Own hits and guild totals                                       |
| Guild totals (unconfirmed) | the shell's waiting-for-confirmation alert and the "Guild average" row only |
| No access                  | the shell's No access notice, with no read                                  |

A caller with no row (no hit and not on the roster) SHALL see the shared empty state "You have no recorded raid hits in these seasons" and the "Guild average" row.

The page SHALL also handle these states:

- Loading SHALL show a skeleton of the two tables, or of the cards on mobile.
- A failure SHALL show the shell's load-failure card with Retry.
- An empty `seasons` SHALL show the shell's "No raid data yet" card.
- A 403 `guildRaidPageHidden` (settings changed since they were read) SHALL refetch the Raid settings, which sends the caller to their first visible page.

#### Scenario: Member

- **GIVEN** a verified Member with the default levels
- **WHEN** they open Tokens
- **THEN** they see their own row with a "You" chip and the "Guild average" row, and no other player

### Requirement: Tokens on mobile is a card per player

On mobile, below the legend, the page SHALL show:

- a sort select: "Lowest average first" (the default), "Highest average first" or "Name"
- one card per row, the "Guild average" card last

Each card SHALL show:

- the label and chips
- one spark-bar per season for the newest six seasons, oldest left. Each bar's height is the value over that season's `tokensPerSeason`, coloured as its cell would be, with the live bar dashed and an empty season hatched.
- the latest value ("12 so far" for the live season)
- the average
- the average bombs

The first 8 cards SHALL show, then "Show all N players", which becomes "Show the first 8" once pressed.

#### Scenario: Phone

- **WHEN** a Leader opens Tokens at 390px
- **THEN** the cards fit the width without horizontal scrolling, sorted lowest average first, with "Show all 24 players" under the eighth

### Requirement: Tokens has tour steps

The Guild Raid tour SHALL add Tokens steps after the shell's:

- desktop: the Settings button (`gp-settings`), the Tokens table (`tokens-table`) and the Bombs table (`tokens-bombs`)
- mobile: the Settings button and the cards (`tokens-cards`)

#### Scenario: Tour

- **WHEN** a Leader plays the tour on Tokens on desktop
- **THEN** it visits the shell steps, then the Settings button, the Tokens table and the Bombs table

### Requirement: Tokens leaves former players out

The Tokens table and cards SHALL show a row only for players who are current guild members. Former players SHALL NOT be listed, and the "Former" chip SHALL NOT appear on Tokens. The Guild average row SHALL stay as the tokens read gives it, still counting former players' spend in the seasons they were members.

#### Scenario: A former player

- **GIVEN** the tokens read lists current members A and B, and former member C
- **WHEN** a member opens Tokens
- **THEN** only A and B have rows, and the Guild average row reads as the API gave it

### Requirement: Tokens marks the live column with an edge and follows the pointer

In the Tokens and Bombs tables, the live season's column SHALL be marked by one solid edge down its left side, from its header through the Guild average row, in the Live chip's text colour, instead of a dashed outline on each cell.

On hover, the row under the pointer SHALL be highlighted, its sticky player and Avg cells included, and so SHALL the column under the pointer, its header and Guild average cell included. The row has the shared table row hover, and the column a veil. Neither SHALL replace a cell's band colour, and SHALL clear when the pointer leaves the table.

#### Scenario: Hovering a cell

- **WHEN** the pointer rests on player B's Season 110 cell
- **THEN** B's row and the Season 110 column are highlighted, and every other cell keeps only its band colour

#### Scenario: The live column

- **GIVEN** Season 115 is live
- **THEN** a solid edge runs down the left of the Season 115 column, and its cells have no dashed outline
