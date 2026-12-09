# quest-event-readiness Specification

## Purpose

The Quest tab's "What can I clear?" card: what the synced roster clears at each tier's cap, with no input.

## Requirements

### Requirement: The Quest tab shows what the roster clears with no input

The Quest tab SHALL show a "What can I clear?" card above the battle list, for the current and for a browsed quest, labelled a rough estimate. From each battle's clear estimate (spec: quest-event-clear-estimates) it SHALL show how many of the battles a suggested team clears (with or without objectives) as a large number "N of M battles", a battle strip with one cell per battle grouped under each tier's rarity icon (cleared cells filled; each group named for screen readers and scrolling the page to that tier's battles), and the points and crates as range meters (a bar solid to the lower bound and lighter to the upper bound, with "<least>–<most> / <max>"): at least, if every cleared battle is won with 3 medals, no Lightning Victory and only the objectives the team surely meets; at most, with full Lightning Victory and every objective the team keeps. Lightning Victory and taking no damage depend on how the player plays, so the lower bound leaves them out. A hint SHALL say what each bound assumes. The featured-hero shards (no bundle) SHALL show with the hero's shard icon. Battles without an estimate SHALL be counted apart. Without a synced roster the card SHALL ask for a sync; with no estimate at all it SHALL say the enemy data or unit power is missing; while the plan loads it SHALL show a placeholder.

#### Scenario: Nubari with a synced roster

- **GIVEN** the roster clears every battle but battle 16 (Legendary) and battle 17 (Mythic)
- **THEN** the card shows "15 of 17 battles", the Legendary group has 1 of 2 cells filled and the Mythic group none, with the points meter reading "<least>–<most> / 8,800"

#### Scenario: Tier chip

- **WHEN** the player taps the Epic group
- **THEN** the page scrolls to the Epic battles

#### Scenario: No roster

- **GIVEN** no synced roster
- **THEN** the card says "Sync your account to see which battles your roster clears."
