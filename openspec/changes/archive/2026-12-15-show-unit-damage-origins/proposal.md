## Why

Severyn (Dec 15 2026): when a unit chip's details open, show the unit's damage types and where each comes from. Damage missions ("Deal 25k Plasma damage") and "deals damage type X" objectives depend on them, and the panel only showed rarity, rank and ability levels.

## What Changes

- The unit chip details (hover tooltip and the tap / long-press panel) list the character's damage types by source: Melee, Ranged, Active ability, Passive ability, each with the damage type icons and names, and the hits for melee and ranged.
- Sources with no damage are left out; ability damage the unit only reacts to (damage-profile exclusions) is not listed, as for objectives.

## Impact

apps/web: entities/legendary-event (damage-profile-exclusions `unitDamageOrigins`, event-unit-chip-details), en/de/fr/es legendaryEvents.json.
