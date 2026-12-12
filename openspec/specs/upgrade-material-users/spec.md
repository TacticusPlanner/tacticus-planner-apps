# upgrade-material-users Specification

## Purpose

Which characters use an upgrade material in their rank-ups, and which of the player's characters still need it, so a player can decide whether to buy or keep a material (V1's Library Upgrades list, REQ-164).

## Requirements

### Requirement: Material details list the characters whose rank-ups use the material

The material details on My game › Inventory › Upgrades SHALL have a "Used by" section listing every character whose rank-up slots use the material: a slot that is the material, or a crafted upgrade whose recipe contains it at any depth. A crafted material SHALL count only where it appears itself, never through its own ingredients. Each character SHALL open its Library page.

#### Scenario: Material used inside a crafted upgrade

- **GIVEN** a character's Stone I slots hold one Bolt and one Plate, and a Plate takes 2 Bolts
- **WHEN** the player opens Bolt's details
- **THEN** that character's row shows ×3

#### Scenario: Character opens its Library page

- **WHEN** the player presses a character in "Used by"
- **THEN** the character's Library page opens

### Requirement: Used by lists a row per character with the ranks and amount

"Used by" SHALL show one row per character: its portrait and name, the lowest and highest rank whose rank-up uses the material (as rank icons), and how many of the material those rank-ups take in total. Rows SHALL run soonest need first (lowest rank that uses it), then by name. A count beside the title SHALL give the number of rows.

#### Scenario: Character using it at two ranks

- **GIVEN** a character's rank-ups use one Bolt at Stone I and one at Iron I
- **WHEN** the player opens Bolt's details
- **THEN** the character has one row showing Stone I to Iron I and ×2

### Requirement: Used by defaults to the owned characters that still need the material

With a synced roster, "Used by" SHALL open on "Still needed": owned characters below a rank that uses the material, or at that rank with a slot that uses it not yet filled, with only the unfilled slots counted. Ranks a character has passed SHALL be left out. A segmented "Still needed / All characters" control SHALL switch to every character, with the characters the player doesn't own muted. Without a synced roster the control SHALL be hidden and every character listed, with no owned or not-owned marks.

#### Scenario: Partly filled rank

- **GIVEN** an owned character is at Stone I with the slot holding a Bolt filled, and its Plate slot not filled
- **WHEN** the player opens Bolt's details
- **THEN** that character's row shows ×2

#### Scenario: Character past every use

- **GIVEN** an owned character is past every rank that uses the material
- **WHEN** the player opens the material's details
- **THEN** that character is not listed under "Still needed", and is listed under "All characters"

#### Scenario: No owned character still needs it

- **WHEN** no owned character still needs the material
- **THEN** "Still needed" says "None of your characters still need it."

### Requirement: Used by shows loading, failure and empty states

While the catalog characters, upgrades or roster are being read, "Used by" SHALL show skeleton rows. A failed read SHALL show the shared local read failure with Retry. A material no character's rank-ups use SHALL say "No character's rank-ups use it." A list of more than 13 characters SHALL show the first 12 and a "Show N more" button.

#### Scenario: Read failure

- **WHEN** the characters catalog can't be read
- **THEN** "Used by" shows the read failure with Retry instead of a list
