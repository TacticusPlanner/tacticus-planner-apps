## Purpose

The readiness figures answer "who can attack right now, and who is wasting token regeneration?" The guild Overview shows them as tiles and a roster with the capped players first. Your overview shows the caller's own figures, and the tiles for a role that doesn't see the Overview. Readiness has no page of its own.

## ADDED Requirements

### Requirement: Tiles show what the guild holds

The Overview, and Your overview where it shows the guild's totals (see `guild-performance-your-overview`), SHALL read `GET guild/raid/readiness` and ignore the shell's season and filters. They SHALL show three tiles from `totals`:

| Tile            | Value                                                                                                                         | Caption                                                                                                      |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Tokens ready    | `tokensHeld` / `tokenSlots`, or "39–40 / 90" when `tokensHeldAtMost` is above `tokensHeld`, with a fill bar over `tokensHeld` | "41 of the 63 slots we can see", from `tokenSlotsShared`; "Held across the roster" when every slot is shared |
| Bombs available | `bombsReady`, green, with a fill bar over `bombPlayers`                                                                       | "of 23 players"                                                                                              |
| Capped & idle   | `cappedPlayers`                                                                                                               | "Nobody capped" at 0; above 0, the names at Whole guild and "Wasting regeneration" below it                  |

The Bombs available tile SHALL also show, below its caption, or on mobile below the row of tiles:

- the least, most and average damage the ready bombs do together, from `bombDamage`: each bomb's average is the middle of the range;
- `activeNow.bombsReady` with the same three figures, and on hover, focus and tap the hour in the viewer's time zone and that these players made a hit in it on at least 2 days of the last two seasons;
- "2 assumed" from `bombsAssumed` when above 0, explained on hover, focus and tap.

The Capped tile SHALL also show, below its caption, "27 burned in season 116" from `totals.burned` in whole tokens, or "37–55 burned" while the two ends differ. Without `burned` it SHALL be left out.

Without `bombDamage`, or for 0 bombs, the damage SHALL be left out.

Above 0, the Capped tile SHALL have a red border and value. The Tokens tile SHALL carry a "−3 not shared" chip when `tokenSlotsNotShared` is above 0 and a "−6 no data" chip when `tokenSlotsNoData` is above 0, each explaining itself on hover, focus and tap.

Assumptions:

- The counts are the API's estimates, from each player's last sync and the raid hits stored since, or without a sync from the guild's hits alone. The hits of a player who just joined can leave a range.
- A player holds at most 3 raid tokens and regeneration stops there.

#### Scenario: Worked example

- **GIVEN** totals of 24 members with 41 to 43 tokens held, 63 slots shared, 3 not shared, 6 without data (72 in all), 9 of 23 known bombs ready and 3 capped
- **WHEN** a Leader opens the Overview
- **THEN** the tiles read "41–43 / 72" with "−3 not shared", "−6 no data" and "41–43 of the 63 slots we can see"; "9" of 23 players; and a red "3" with the three names

#### Scenario: Damage of the ready bombs

- **GIVEN** 16 of 30 bombs ready, 1 of them assumed, doing 14,340 to 18,960 each
- **WHEN** a Leader opens the Overview
- **THEN** the Bombs tile reads "16", "of 30 players", "16 bombs: 229.44K–303.36K damage, 266.40K on average" and "1 assumed"

#### Scenario: Everyone shares and nobody is capped

- **GIVEN** totals where every slot is shared and `cappedPlayers` is 0
- **WHEN** the tiles render
- **THEN** there is no chip, the caption reads "Held across the roster", and the Capped tile is neutral and reads "Nobody capped"

### Requirement: The roster lists players with the capped ones first

Below the tiles, the Overview's "Who can attack" SHALL list the read's `players`. On desktop it SHALL be a table:

| Column     | Content                                                                                                                                                                            |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Player     | the label, with a "You" chip on the caller's row                                                                                                                                   |
| Tokens     | one pip per slot, filled to the count, plus "2/3"; for a range the pips up to `atMost` are pale and the text reads "1–2/3"; at the maximum the row is tinted red and adds "capped" |
| Next token | a countdown "in 4h 12m", "Full", or "—" for a range                                                                                                                                |
| Burned     | the tokens the player burned in that season, "3.7", or "9.1–11.1" for a range; "—" when unknown                                                                                    |
| Bomb       | an icon with "Ready" or "Not ready"                                                                                                                                                |
| Bomb ready | a countdown to the next bomb, or "—" when ready                                                                                                                                    |
| Teams      | an icon per used raid comp, named on hover, focus and tap                                                                                                                          |

Every column but Teams SHALL sort. The default order SHALL be capped players first, then most tokens (a range by its lower end, then its upper), then soonest next token, then label. Rows that are not `Shared` SHALL go last, `NotShared` before `NoData`.

A `NotShared` row SHALL read "Not shared · counts in no tile" across its token and bomb columns, and a `NoData` row "No token data · no recent sync and no raid hits read". Both keep their Teams. The caller's own `NotShared` row SHALL show their figures with the note "Only you see this".

Colour SHALL never be the only signal: capped rows say "capped", and pips carry the count as text.

#### Scenario: Default order

- **GIVEN** A with 3 of 3, B with 1 of 3, C with 2 of 3, D who opted out and E without data
- **WHEN** a Leader opens the Overview
- **THEN** the rows read A, C, B, D, E, and A's row is tinted and says "capped"

#### Scenario: Opted out

- **WHEN** a Leader's roster has a player who turned sharing off
- **THEN** that row reads "Not shared · counts in no tile"

#### Scenario: No Planner account

- **WHEN** a Leader's roster has a guildmate who never used Planner
- **THEN** that row shows the tokens and bomb the guild's hits tell, and says on hover, focus and tap that there is no recent sync

#### Scenario: A range

- **GIVEN** a player whose hits leave 1 or 2 tokens possible
- **WHEN** a Leader opens the Overview
- **THEN** the row reads "1–2/3" with no countdown and is not marked as capped

#### Scenario: Opted-out caller

- **GIVEN** a Member who turned sharing off
- **GIVEN** a guild that shows Members the Overview
- **WHEN** they open it
- **THEN** their row shows their tokens and bomb with "Only you see this"

### Requirement: Countdowns run live and carry on the estimate

Countdowns SHALL tick without another read. When a next token or bomb is due, the page SHALL add it and start the next countdown from `regenSeconds`, or show "Full" at the maximum, and the tiles and order SHALL follow. A range and the burned tokens SHALL stay as they are until the next read. Time SHALL be measured from the response's `asOf`, not the device's clock, so a wrong device clock does not shift the counts.

#### Scenario: A token arrives while the page is open

- **GIVEN** a row with 2 of 3 tokens and the next due in one minute
- **WHEN** a minute passes
- **THEN** the row reads 3/3 and "Full", moves to the capped rows, and the tiles count one more token and one more capped player

### Requirement: Readiness says how fresh it is

Next to the tiles, the page SHALL say "Estimated from each player's last sync and raid hits as of 14:05", from `hitsObservedAt`, and explain on demand that tokens regenerate, that hits made since then are not counted yet, that a player without a sync is worked out from their raid hits, what a range means, what a burned token is, and that a bomb is ready 18 hours after the player's last bomb hit. Each `Shared` row SHALL give "Synced 3 hours ago", or "No recent sync, worked out from raid hits", on hover, focus and tap.

When the page opens and `hitsObservedAt` is more than one hour old or null, it SHALL request one refresh of the raid status in the background, keep the current figures meanwhile, and read readiness again when it succeeds. It SHALL NOT refresh again while it stays open. A failed background refresh SHALL leave the figures and their time as they are.

#### Scenario: Old hits

- **GIVEN** raid hits last read two hours ago
- **WHEN** a member opens the Overview or Your overview
- **THEN** the figures show at once, one refresh is requested, and the figures update when it succeeds

#### Scenario: Recent hits

- **GIVEN** raid hits read ten minutes ago
- **WHEN** a member opens the Overview or Your overview
- **THEN** no refresh is requested

### Requirement: Readiness follows the level

On the Overview:

| Level                      | Body                             |
| -------------------------- | -------------------------------- |
| Whole guild                | tiles and every row              |
| Own hits and guild totals  | tiles and the caller's own row   |
| Guild totals (unconfirmed) | the shell's banner and the tiles |
| Own hits only              | the caller's own row             |

A "Hide my readiness" link SHALL open Guild Settings › Personal at every level with an own row, on the Overview and next to the guild's totals on Your overview. It SHALL read "Share my readiness" while the caller has opted out. The figures SHALL have their own loading skeleton and a load failure with Retry.

#### Scenario: Member

- **GIVEN** a guild that shows Members the Overview
- **WHEN** a Member with the default levels opens it
- **THEN** they see the tiles, their own row and "Hide my readiness", and no other player

#### Scenario: Load failure

- **WHEN** the readiness read fails
- **THEN** its place shows an error with Retry, and the boss card and the toolbar stay

### Requirement: Readiness on mobile

On mobile the tiles SHALL sit in one row of three small tiles, with the chips under them. The table SHALL become compact rows: label, pips with the count and next token on one line, and the bomb as an icon with an accessible name. Tapping a row SHALL open its bomb countdown, teams and sync time. The list SHALL show the first 10 rows, then "Show N more players". Nothing SHALL scroll sideways at 390px.

#### Scenario: Phone

- **GIVEN** 24 rows
- **WHEN** a Leader opens the Overview at 390px
- **THEN** 10 rows show in the default order, and "Show 14 more players" shows the rest
