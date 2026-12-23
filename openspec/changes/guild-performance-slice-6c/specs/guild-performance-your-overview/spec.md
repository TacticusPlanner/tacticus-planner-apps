## ADDED Requirements

### Requirement: Right now sums up the caller's tokens and trend

After Your season, Your overview SHALL show "Right now": up to three cards that ignore the shell's season, so they SHALL also show when that season has no hits or can't be read.

| Card               | Content                                                                                                                                         | Opens        |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| Tokens and bomb    | token pips with "2/3", the next token's countdown or "Full", and the bomb as "Ready" or its countdown, estimated and ticking as on the Overview | the Overview |
| Tokens this season | "18 so far of 28", last season's count and the caller's average                                                                                 | Tokens       |
| PI trend           | the latest PI and "+0.03 since last season" in its band colour                                                                                  | History      |

Tokens and bomb SHALL always show, and link only while the Overview is visible to the caller's role. The other two SHALL show only while the page they open is visible to it. Right now's figures come from the same reads as those pages, on the caller's own row:

- **Tokens and bomb** SHALL show the caller's own figures even when they opted out. With neither a recent sync nor raid hits to tell from, it SHALL read "Sync your player data to see your tokens".
- **Tokens this season** SHALL read "0 so far of 28" for a live season without hits, and show the last final season when none is live.
- **PI trend** SHALL use the shell's filter and compare the two newest seasons in which the caller has a PI, naming the earlier one when it is not the season just before. With one such season it SHALL show the PI and no change, and with none it SHALL be left out.

One card failing SHALL show an error with Retry in that card only. At Guild totals (unconfirmed), Right now SHALL be left out.

On mobile, Tokens and bomb SHALL be one full-width row card, with the other two at half width below it.

#### Scenario: Worked example

- **GIVEN** a Member with 2 of 3 tokens, a bomb ready, 18 tokens so far of 28, and PIs of 1.06 in 114 and 1.09 in 115
- **WHEN** they open Your overview
- **THEN** the cards read "2/3" with a countdown and "Ready", "18 so far of 28", and "1.09" with "+0.03 since last season"

#### Scenario: Leaders hide History

- **GIVEN** a guild that hides History from Members
- **WHEN** a Member opens Your overview
- **THEN** the PI trend card is absent and the other two show

#### Scenario: Never synced

- **GIVEN** a Member without synced player data, in a guild whose raid hits were never read
- **WHEN** they open Your overview
- **THEN** the Tokens and bomb card reads "Sync your player data to see your tokens"

### Requirement: Your overview shows the guild's totals to a role without the Overview

While the Overview is hidden from the caller's role and the caller's level has the guild's totals, Your overview SHALL show "Your guild right now" after Right now: the readiness tiles without names, the freshness line and the "Hide my readiness" link (see `guild-performance-readiness`). A member waiting for confirmation SHALL see it without the link. It SHALL use the same read as the Tokens and bomb card, and show its own loading state and an error with Retry.

#### Scenario: Member with the default settings

- **GIVEN** a guild with the default levels and hidden pages
- **WHEN** a Member opens Your overview
- **THEN** they see their own card, then the guild's tiles and "Hide my readiness", and no other player's name

#### Scenario: The Overview is visible

- **WHEN** a Leader opens Your overview
- **THEN** "Your guild right now" is absent, and the Tokens and bomb card opens the Overview

#### Scenario: Own hits only

- **WHEN** a caller whose level is Own hits only opens Your overview
- **THEN** "Your guild right now" is absent

## MODIFIED Requirements

### Requirement: Your overview has tour steps

The Guild Raid tour SHALL add Your overview steps after the shell's: Your season, Right now, Your guild right now, the per-encounter comparison, and Your best hits with Copy for Discord, on desktop and mobile. A step whose target is not shown SHALL be skipped.

#### Scenario: Tour

- **WHEN** a Member plays the tour on Your overview
- **THEN** it visits the shell steps, then Your season, Right now, Your guild right now, the comparison and the best hits
