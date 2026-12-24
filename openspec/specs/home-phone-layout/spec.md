# home-phone-layout Specification

## Purpose

Defines the phone Home (below 768px): its sections and their order, the search field, quick links, the single notice slot, the Right now token tiles, the Events carousel, the Guild card and the compact Legendary Event card. The desktop Home is defined by the home-* widget specs.

## Requirements

### Requirement: The phone Home lists its sections in a fixed order

Below 768px Home SHALL show, top to bottom: a search field, the quick links, at most one notice, Right now, Events, the Guild card, the Legendary Event card and the Events calendar. Daily raids and Your projects SHALL show only on desktop (the bar's Dailies and Plan reach them). The desktop Home SHALL be unchanged.

#### Scenario: Phone Home order

- **WHEN** a signed-in user in a registered guild opens Home on a phone
- **THEN** the search field, quick links, Right now, Events, Guild, Legendary Event and calendar show in that order, and Daily raids and Your projects do not

### Requirement: Home search opens the Menu with its field focused

The phone Home's search field SHALL be a button that opens the Menu sheet with its search field focused, so the keyboard comes up at once. It SHALL show the same placeholder as the Menu's search field ("Search units, items and pages", which the desktop top bar's search launcher also shows), so the field reads the same before and after the tap. The Menu SHALL NOT focus its field when opened from More.

#### Scenario: Tapping Home search

- **WHEN** a user taps the search field on the phone Home
- **THEN** the Menu sheet opens and its search field has focus

### Requirement: Quick links are a fixed list grouped by Menu section

The quick links SHALL be one sideways-scrolling row of tiles, grouped in Menu order with a small caption and one tint per group: My Game (Collection, Campaign events, Teams), Plan (Projects, Insights, Schedule), Guild (Members, Settings, War history) and Library (Characters, Shops, Raid bosses). Each tile SHALL show the page's game art, or its lucide glyph where the page has none, over a short label, and open the page. The list SHALL NOT include pages the bottom bar or Home's own cards already reach.

#### Scenario: Opening a quick link

- **WHEN** a user taps the Teams tile
- **THEN** My Game › Teams opens

### Requirement: The phone Home shows at most one notice

The survey banner, promo code banners, the What's new card and the Install app card SHALL share one notice slot on the phone Home, in that priority order: only the first one that has something to show SHALL render, and dismissing it SHALL let the next one show. With none to show the slot SHALL take no space and have no heading.

#### Scenario: Survey and What's new both pending

- **WHEN** a user has an open survey and an unread What's new item
- **THEN** only the survey banner shows, and the What's new card shows once the survey is dismissed

### Requirement: The Guild card shows only rows with data

The phone Home SHALL show a Guild card only for a user in a registered guild. It SHALL show a Guild Raid row (tokens and bombs) and a Guild War row (the current or next phase) only when each has data, and a link to Members. Without a guild the card SHALL NOT render.

#### Scenario: No guild

- **WHEN** a user without a registered guild opens Home on a phone
- **THEN** no Guild card shows

### Requirement: The phone Legendary Event card is compact and names the next event

The phone Home's Legendary Event card SHALL show one header row (event, run and time left) and the three lanes side by side as progress bars, then one row naming the following Legendary Event and when it starts, when one is known.

#### Scenario: Next event row

- **WHEN** a Legendary Event is running and another is scheduled after it
- **THEN** the card shows the running event's three lanes and a row naming the next event with its start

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
