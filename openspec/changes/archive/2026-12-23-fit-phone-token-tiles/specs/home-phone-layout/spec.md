## REMOVED Requirements

### Requirement: Right now and Events are carousels

**Reason**: Right now is no longer a carousel; its tokens show all at once.
**Migration**: Replaced by "Right now shows every token at once" and "Events is a carousel".

## ADDED Requirements

### Requirement: Right now shows every token at once

On a phone, Right now SHALL show the player's token types as one row of five equal columns of upright tiles, capped ones first, with no sideways scroll. Each tile SHALL show, top to bottom, the token's icon in its ring, a one-word name, its count, and "Capped", "Ready" (the next token has come since the last sync) or the countdown to the next token. The number of capped tokens SHALL show beside the heading.

#### Scenario: Five tokens on a 360px phone

- **WHEN** a player with all five token types opens Home on a 360px wide phone
- **THEN** Arena, Raid, Bombs, Onslaught and Salvage all show in one row, each with its whole name, count and timer, without scrolling

### Requirement: Token tiles open their page and read in full

Tiles for Guild Raid, bombs and Onslaught tokens SHALL open their page. A tile's full token name SHALL be available to screen readers. While loading, placeholders SHALL take the tiles' own shape, or one full-width row when the device had no tokens last time.

#### Scenario: Tapping a token tile

- **WHEN** the player taps the Onslaught tile
- **THEN** My Game › Onslaught opens

### Requirement: Events is a carousel

Events SHALL be a sideways-scrolling row of cards, running events first with a Live badge and the time left, then upcoming ones with their start; each card SHALL end in its planner action ("Raid for points", "Plan missions", "Plan quest", "Plan teams", "Plan campaign", "Plan survival", "Plan shop") and open that planner. Guild War SHALL NOT show in Events (the Guild card has it). A Calendar button SHALL scroll to the Events calendar.

#### Scenario: A live Incursion

- **WHEN** an Incursion is running
- **THEN** the first Events card shows it with a Live badge, the time left and "Plan teams", and tapping it opens the Incursion planner
