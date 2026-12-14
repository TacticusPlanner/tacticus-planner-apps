# library-upgrades Specification

## Purpose

A public Library page listing every upgrade material with its recipe, where to farm it and the characters that use it (V1's Library Upgrades page, REQ-164).

## Requirements

### Requirement: Library lists every upgrade material

Library › Upgrades (`/library/upgrades`) SHALL list every upgrade material in the catalog as a tile with its icon on its rarity frame and its name, leaving out the game's "Coming soon" placeholders. Tiles SHALL run highest rarity first, then stat (Health, Damage, Armour), basic before crafted, then name. The page SHALL be open without signing in.

#### Scenario: Signed-out visitor

- **WHEN** a signed-out visitor opens Library › Upgrades
- **THEN** every material is listed, grouped by rarity, Mythic first

### Requirement: Upgrades list can be searched, filtered and grouped

The toolbar SHALL offer a name search, a Filters control with Rarity and Stat (several at once) and Kind (Basic and crafted, Basic, Crafted), Clear filters while anything narrows the list, and Group by None, Rarity (default) or Stat. The search, filters, grouping and the open material SHALL live in the URL. A list with no match SHALL show the no-match state with one action that clears what narrows it.

#### Scenario: Crafted only

- **WHEN** the player sets Kind to Crafted
- **THEN** only crafted materials are listed and the Filters badge counts 1

### Requirement: A material opens its Library details

A tile SHALL open the material's details (a dialog on desktop, a bottom sheet on a phone), kept in `?material=`: the material's rarity, stat and kind, its recipe as a tree without holdings, where to farm a basic material (cheapest energy per drop first), and "Used by" as on My game › Inventory (see `upgrade-material-users`). Closing it SHALL return focus to the tile.

#### Scenario: Crafted material

- **WHEN** the player opens a crafted material
- **THEN** its recipe is listed with each part's count, without "have", and its Used by list follows

#### Scenario: Shared link

- **WHEN** someone opens `/library/upgrades?material=<id>`
- **THEN** that material's details are open

### Requirement: Navigation search opens a material on Library when there is no inventory

Navigation search SHALL list upgrade materials for every visitor. A material SHALL open My game › Inventory › Upgrades searched for its name when the player has an inventory, and its Library › Upgrades details otherwise.

#### Scenario: Signed out

- **WHEN** a signed-out visitor picks a material in navigation search
- **THEN** its details open on Library › Upgrades

### Requirement: Crafted details show the energy to craft one

The Library details of a crafted material SHALL show, under its recipe, the energy to farm its parts: its recipe reduced to basic materials, each at the battle with the lowest energy per drop on average, reached or not. A part no battle drops SHALL be left out and the energy marked "+". When no part is farmable it SHALL say that no battle drops its parts.

#### Scenario: Energy to craft

- **GIVEN** a crafted material made of 2 of a basic material that drops at 50% from a 6-energy battle
- **WHEN** the player opens it on Library › Upgrades
- **THEN** its details read "24 energy to farm its parts"
