# quest-event-readiness Specification

## Purpose

The Quest tab's "What can I clear?" card: what the synced roster clears at each tier's cap, with no input.

## Requirements

### Requirement: The Quest tab shows what the roster clears with no input

The Quest tab SHALL show a "What can I clear?" card above the battle list, for the current and for a browsed quest, labelled a rough estimate. From each battle's clear estimate (spec: quest-event-clear-estimates) it SHALL show how many of the battles a suggested team clears (with or without objectives), how many of those clear only narrowly ("only just"), a chip per tier with cleared / battles (the tier's rarity icon, named for screen readers), and the points, crates and featured-hero shards (no bundle) if every cleared battle is won with 3 medals and full Lightning Victory. Battles without an estimate SHALL be counted apart. Without a synced roster the card SHALL ask for a sync; with no estimate at all it SHALL say the enemy data or unit power is missing; while the plan loads it SHALL show a placeholder.

#### Scenario: Nubari with a synced roster

- **GIVEN** the roster clears every battle but battle 16 (Legendary) and battle 17 (Mythic)
- **THEN** the card says "Your roster clears 15 of 17 battles", the Legendary chip shows 1/2 and the Mythic chip 0/1, with about 7,800 / 8,800 points

#### Scenario: No roster

- **GIVEN** no synced roster
- **THEN** the card says "Sync your account to see which battles your roster clears."
