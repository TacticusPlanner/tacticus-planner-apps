## MODIFIED Requirements

### Requirement: A unit chip offers the unit's details

A unit chip SHALL offer a details panel. It SHALL replace the native title tooltip and contain:

- **The unit's long name:** the first of the unit's other names in the current language when it has one that differs from the display name; otherwise the display name.
- **Its rarity:** letter badge, rarity name and its stars (or mythic wings).
- **Its rank name.**
- **Its ability levels**, in words ("Active 8 · Passive 8").
- **Its damage types by source**, for a character the catalog knows, owned or locked: one line each for Melee, Ranged, Active ability and Passive ability with the damage type icons and names, and the hits for the melee and ranged attacks ("Melee · Power · 3 hits"). A source with no damage SHALL be left out, and ability damage the unit only reacts to (its damage-profile exclusions) SHALL NOT be listed.

A locked unit's details SHALL show the long name, "Not owned" and its damage types. With no roster they SHALL show the long name and damage types only.

The details panel (opened by a click, Enter or a long-press) SHALL end with an **Open in Library** link to the unit's Library character page (`/library/characters/:id`), which shows its abilities at the player's levels, for owned and locked units alike. The hover/focus tooltip SHALL NOT hold the link, so it stays non-interactive. A tap on a chip SHALL NOT navigate by itself.

Opening the details:

- **With a mouse:** on hover after a short delay; hidden on leave.
- **With the keyboard:** on focus, where the chip can take focus. A unit-table chip is a button that starts a team. A Teams card member chip SHALL be a button that opens the details panel on click or Enter. Chips inside another control (a picker tile) or a popover (token cards) SHALL NOT be separate tab stops; there, keyboard users rely on the chip's accessible name.
- **Moving through a unit table:** each lane's unit table SHALL be a single Tab stop (the last focused unit, at first the top of the first column). The arrow keys SHALL move between units (up and down within a column, left and right to the next column with units), and Home and End to a column's first and last unit. The table SHALL describe this to assistive technology ("Use the arrow keys to move between units.").
- **Focus ring:** a focused chip SHALL show the full-strength focus ring, at least 3:1 against the card.
- **On touch:** a long-press of about half a second SHALL open the same details as a panel that a tap outside closes. A normal tap SHALL keep the chip's own action (unit table: start a team; team card: open the details), and a long-press SHALL NOT also trigger that action.

#### Scenario: Hover shows details

- **GIVEN** the user owns `templHelbrecht` at Legendary with 4 red stars, rank Diamond 1, active 8 and passive 8
- **WHEN** the user hovers his chip with a mouse
- **THEN** the details show "High Marshal Helbrecht", the "L" badge with "Legendary" and four red stars, "Diamond I", and "Active 8 · Passive 8"

#### Scenario: Details fall back to the display name

- **GIVEN** a unit with no other name in the current language
- **WHEN** its details open
- **THEN** they show its display name as the long name

#### Scenario: Keyboard focus on a table chip

- **WHEN** a keyboard user tabs to a unit-table chip
- **THEN** its details show, and Enter starts a team with that unit as before

#### Scenario: One Tab stop per unit table

- **GIVEN** the board shows three lanes with their unit tables
- **WHEN** a keyboard user presses Tab from the lane selection
- **THEN** each lane's unit table takes one Tab stop, not one per unit
- **AND** the arrow keys move focus between that table's units, and Tab leaves the table

#### Scenario: Team card member details from the keyboard

- **WHEN** a keyboard user focuses a member chip on a Teams card and presses Enter
- **THEN** the member's details panel opens

#### Scenario: Long-press on touch

- **GIVEN** a touch device
- **WHEN** the user long-presses a unit-table chip
- **THEN** the details panel opens, the team editor doesn't open, and a tap outside closes the panel

#### Scenario: Normal tap on touch

- **GIVEN** a touch device
- **WHEN** the user taps a unit-table chip
- **THEN** the team editor opens on a new team starting with that unit, and no details panel opens

#### Scenario: Locked unit details

- **GIVEN** the user doesn't own `templAncient`
- **WHEN** his chip's details open
- **THEN** they show "Ancient Thoread" and "Not owned", and no rarity, rank or ability levels

#### Scenario: Details panel links to the Library

- **GIVEN** the Next token card on LRE › Current run shows `templHelbrecht` in its team
- **WHEN** the user taps his chip
- **THEN** the details panel opens with an "Open in Library" link to `/library/characters/templHelbrecht`
- **AND** following it opens his Library page, and Back returns to the event page

#### Scenario: Hover tooltip has no link

- **WHEN** the user hovers a unit chip with a mouse
- **THEN** the tooltip shows the details without the "Open in Library" link

#### Scenario: Details list damage types by source

- **GIVEN** the catalog lists `templHelbrecht` with Power melee (3 hits), Bolter ranged (2 hits) and Bolter active ability damage, and no passive ability damage
- **WHEN** his chip's details open
- **THEN** they show "Melee" with Power and "3 hits", "Ranged" with Bolter and "2 hits", and "Active ability" with Bolter
- **AND** no "Passive ability" line

#### Scenario: Damage the unit only reacts to is left out

- **GIVEN** `thousSekhetar`'s catalog passive ability damage is Psychic, which his damage-profile exclusions name
- **WHEN** his chip's details open
- **THEN** no "Passive ability" line lists Psychic
